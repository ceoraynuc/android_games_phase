// The Wardrobe: original contestant costumes (body colour + pattern + hat). Prices in show coins;
// the last two also need applause (rating points) so they feel earned.
export const COSTUMES = [
  { id: 'bubblegum', name: 'Bubblegum', body: '#FF6FB5', belly: '#FFF7E8', pattern: 'plain', hat: 'party', price: 0 },
  { id: 'banana', name: 'Banana Split', body: '#FFD43B', belly: '#FFF7E8', pattern: 'freckles', hat: 'leaf', price: 40 },
  { id: 'chef', name: 'Chef Bun', body: '#FFF7E8', belly: '#FFD9A8', pattern: 'apron', hat: 'chef', price: 60 },
  { id: 'dino', name: 'Dino Dash', body: '#6BD36B', belly: '#D6F5C8', pattern: 'spots', hat: 'spikes', price: 80 },
  { id: 'bee', name: 'Busy Bee', body: '#FFD43B', belly: '#FFD43B', pattern: 'stripes', hat: 'antennae', price: 100 },
  { id: 'crown', name: 'Royal Jelly', body: '#4C8DFF', belly: '#CFE0FF', pattern: 'sash', hat: 'crown', price: 140 },
  { id: 'disco', name: 'Disco Fever', body: '#B78BFF', belly: '#F3E8FF', pattern: 'sparkle', hat: 'afro', price: 180, applause: 12 },
  { id: 'astro', name: 'Moon Bean', body: '#F4F6FA', belly: '#FF6FB5', pattern: 'suit', hat: 'helmet', price: 240, applause: 24 },
];
export const costume = (id) => COSTUMES.find((c) => c.id === id) || COSTUMES[0];

// NPC contestants wear random looks from this list of colour/hat combos (never the player's exact one)
export const NPC_LOOKS = [
  { body: '#4C8DFF', belly: '#E1ECFF', pattern: 'plain', hat: 'cap' },
  { body: '#6BD36B', belly: '#E3F8DA', pattern: 'spots', hat: 'none' },
  { body: '#FF8A3D', belly: '#FFE7D1', pattern: 'stripes', hat: 'bow' },
  { body: '#FFD43B', belly: '#FFF7E8', pattern: 'plain', hat: 'party' },
  { body: '#26C6C6', belly: '#D7F7F7', pattern: 'freckles', hat: 'cap' },
  { body: '#FF6FB5', belly: '#FFE3F1', pattern: 'spots', hat: 'bow' },
  { body: '#9C7BFF', belly: '#EEE7FF', pattern: 'plain', hat: 'leaf' },
  { body: '#F25C5C', belly: '#FFE1E1', pattern: 'stripes', hat: 'none' },
  { body: '#8FD14F', belly: '#EEF9E2', pattern: 'plain', hat: 'party' },
  { body: '#3B6FE0', belly: '#DCE6FF', pattern: 'freckles', hat: 'bow' },
  { body: '#FFB23F', belly: '#FFF0D6', pattern: 'spots', hat: 'cap' },
];
