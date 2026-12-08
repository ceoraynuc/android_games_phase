// Builds the game's character GLBs from the CC0 Quaternius "Universal Base Characters" and
// "Universal Animation Library" 1+2 (see CREDITS.md). Run bake_outfit.py first.
//
// node build_hero.mjs <quaterniusRoot> <bakeDir> <outDir>
//   zain.glb  = male base + Zain's baked outfit + parted hair + the animation clips the game uses
//   noor.glb  = female base + Noor's outfit + bun hair (no clips: the game re-targets Zain's by bone name)
//   bilal.glb = male base + Bilal's outfit + buzzed hair (no clips)
// Bone translations are only kept for root/pelvis (the clips then keep each body's own proportions),
// constant scale tracks are dropped, textures are resized for phones.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [, , QROOT, BAKE, OUT] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const UBC = path.join(QROOT, 'Universal Base Characters[Standard]/Universal Base Characters[Standard]');
const UAL1 = path.join(QROOT, 'Universal Animation Library[Standard]/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb');
const UAL2 = path.join(QROOT, 'Universal Animation Library 2[Standard]/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb');

// game clip name <- library clip name
const CLIPS = {
  Idle: 'Idle_Loop', Walk: 'Walk_Loop', Jog: 'Jog_Fwd_Loop', Sprint: 'Sprint_Loop',
  JumpStart: 'Jump_Start', JumpAir: 'Jump_Loop', JumpLand: 'Jump_Land', Roll: 'Roll',
  Death: 'Death01', Hit: 'Hit_Knockback', Cheer: 'Yes', Dance: 'Dance_Loop', No: 'Idle_No_Loop',
  FoldArms: 'Idle_FoldArms_Loop', Torch: 'Idle_Torch_Loop', Talk: 'Idle_Talking_Loop', Call: 'Idle_Rail_Call',
  Interact: 'Interact', Climb: 'ClimbUp_1m', Sit: 'Sitting_Idle_Loop', SitExit: 'Sitting_Exit', Lay: 'LayToIdle',
  Crouch: 'Crouch_Idle_Loop', Lantern: 'Idle_Lantern_Loop', Phone: 'Idle_TalkingPhone_Loop',
};

async function img(file, size, fmt) {
  let s = sharp(file).resize(size, size);
  s = fmt === 'jpeg' ? s.jpeg({ quality: 86, mozjpeg: true }) : s.png({ compressionLevel: 9 });
  return new Uint8Array(await s.toBuffer());
}

async function build(who, baseFile, hairFile, withClips) {
  const doc = await io.read(path.join(UBC, 'Base Characters/Godot - UE', baseFile));
  const root = doc.getRoot();
  const buf = root.listBuffers()[0];
  const nodesByName = new Map(root.listNodes().map((n) => [n.getName(), n]));
  const skin = root.listSkins()[0];
  const joints = skin.listJoints();
  const jIndex = new Map(joints.map((j, i) => [j.getName(), i]));

  // body: baked positions + textures
  const bodyMesh = root.listMeshes().find((m) => /Retopology|Body/i.test(m.getName())) || root.listMeshes()[2];
  const prim = bodyMesh.listPrimitives()[0];
  const pos = new Float32Array(fs.readFileSync(path.join(BAKE, `${who}_positions.bin`)).buffer.slice(0));
  prim.getAttribute('POSITION').setArray(pos);
  const mat = prim.getMaterial();
  mat.setName(`M_${who}`);
  mat.getBaseColorTexture().setImage(await img(path.join(BAKE, `${who}_base.jpg`), 1024, 'jpeg')).setMimeType('image/jpeg').setURI(`${who}_base.jpg`);
  mat.getNormalTexture().setImage(await img(path.join(BAKE, `${who}_normal.png`), 1024, 'png')).setMimeType('image/png').setURI(`${who}_normal.png`);
  mat.getMetallicRoughnessTexture().setImage(await img(path.join(BAKE, `${who}_rough.jpg`), 512, 'jpeg')).setMimeType('image/jpeg').setURI(`${who}_rough.jpg`);
  mat.setDoubleSided(false);

  // hair (rigged to the head bone in its own copy of the skeleton): re-map its joints to ours
  const hdoc = await io.read(hairFile);
  const hprim = hdoc.getRoot().listMeshes()[0].listPrimitives()[0];
  const hskin = hdoc.getRoot().listSkins()[0];
  const hj = hskin.listJoints().map((j) => jIndex.get(j.getName()));
  const acc = (a, type) => doc.createAccessor().setType(type).setArray(a).setBuffer(buf);
  const J = hprim.getAttribute('JOINTS_0').getArray();
  const J2 = new Uint16Array(J.length);
  for (let i = 0; i < J.length; i++) J2[i] = hj[J[i]] ?? 0;
  const hp = doc.createPrimitive()
    .setAttribute('POSITION', acc(new Float32Array(hprim.getAttribute('POSITION').getArray()), 'VEC3'))
    .setAttribute('NORMAL', acc(new Float32Array(hprim.getAttribute('NORMAL').getArray()), 'VEC3'))
    .setAttribute('TEXCOORD_0', acc(new Float32Array(hprim.getAttribute('TEXCOORD_0').getArray()), 'VEC2'))
    .setAttribute('JOINTS_0', acc(J2, 'VEC4'))
    .setAttribute('WEIGHTS_0', acc(new Float32Array(hprim.getAttribute('WEIGHTS_0').getArray()), 'VEC4'))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(hprim.getIndices().getArray())).setBuffer(buf));
  // the hair uses the same texture set as the eyebrows (MI_Hair_1 / _2)
  const hairMatSrc = hprim.getMaterial();
  const hairTexName = hairMatSrc.getBaseColorTexture().getURI();
  let hairMat = root.listMaterials().find((m) => m.getName().startsWith('MI_Hair'));
  if (!/Hair_1/.test(hairTexName) || !hairMat) {
    hairMat = doc.createMaterial('MI_Hair_2').setMetallicFactor(0).setRoughnessFactor(0.8).setDoubleSided(true)
      .setBaseColorTexture(doc.createTexture('hair2').setImage(await img(path.join(path.dirname(hairFile), 'T_Hair_2_BaseColor.png'), 512, 'png')).setMimeType('image/png').setURI('hair2.png'));
  }
  hp.setMaterial(hairMat);
  const hairMesh = doc.createMesh('Hair').addPrimitive(hp);
  const bodyNode = root.listNodes().find((n) => n.getMesh() === bodyMesh);
  const hairNode = doc.createNode('Hair').setMesh(hairMesh).setSkin(skin);
  (bodyNode.getParentNode() || root.listScenes()[0]).addChild(hairNode);
  const HAIRCOL = { zain: [0.09, 0.06, 0.045, 1], noor: [0.13, 0.07, 0.045, 1], bilal: [0.05, 0.04, 0.035, 1] }[who];
  for (const m of root.listMaterials()) {
    if (!m.getName().startsWith('MI_Hair')) continue;
    m.setBaseColorFactor(HAIRCOL).setRoughnessFactor(0.62);
    const t = m.getBaseColorTexture(); if (t && t.getSize()?.[0] > 512) t.setImage(await img(Buffer.from(t.getImage()), 512, 'png')).setMimeType('image/png');
    const n = m.getNormalTexture(); if (n) m.setNormalTexture(null);
  }
  for (const m of root.listMaterials()) {
    if (!m.getName().startsWith('MI_Eye')) continue;
    const t = m.getBaseColorTexture(); if (t) t.setImage(await img(Buffer.from(t.getImage()), 256, 'png'));
    m.setNormalTexture(null);
  }

  // trim unused vertex streams
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    for (const s of p.listSemantics()) if (/TEXCOORD_[1-9]|COLOR_/.test(s)) p.setAttribute(s, null);
  }

  if (withClips) {
    const libs = [await io.read(UAL1), await io.read(UAL2)];
    for (const [game, lib] of Object.entries(CLIPS)) {
      const src = libs.flatMap((d) => d.getRoot().listAnimations()).find((a) => a.getName() === lib);
      if (!src) { console.warn('missing clip', lib); continue; }
      const anim = doc.createAnimation(game);
      for (const ch of src.listChannels()) {
        const target = nodesByName.get(ch.getTargetNode().getName());
        const pathName = ch.getTargetPath();
        if (!target) continue;
        if (pathName === 'scale') continue;
        if (pathName === 'translation' && !['root', 'pelvis'].includes(target.getName())) continue;
        const s = ch.getSampler();
        const inp = acc(new Float32Array(s.getInput().getArray()), 'SCALAR');
        const out = acc(new Float32Array(s.getOutput().getArray()), s.getOutput().getType());
        const sm = doc.createAnimationSampler().setInput(inp).setOutput(out).setInterpolation(s.getInterpolation());
        anim.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(pathName).setSampler(sm));
      }
    }
    await doc.transform(resample({ tolerance: 1e-4 }));
  }
  await doc.transform(dedup(), prune());
  fs.mkdirSync(OUT, { recursive: true });
  const out = path.join(OUT, `${who}.glb`);
  await io.write(out, doc);
  console.log(who, '->', out, (fs.statSync(out).size / 1024).toFixed(0), 'KB', root.listAnimations().length, 'clips');
}

const HAIR = path.join(UBC, 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)');
const which = process.argv[5] ? process.argv[5].split(',') : ['zain', 'noor', 'bilal'];
if (which.includes('zain')) await build('zain', 'Superhero_Male_FullBody.gltf', path.join(HAIR, 'Hair_SimpleParted.gltf'), true);
if (which.includes('noor')) await build('noor', 'Superhero_Female_FullBody.gltf', path.join(HAIR, 'Hair_Buns.gltf'), false);
if (which.includes('bilal')) await build('bilal', 'Superhero_Male_FullBody.gltf', path.join(HAIR, 'Hair_Buzzed.gltf'), false);
