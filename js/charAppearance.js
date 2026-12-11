import * as THREE from 'three';

export const MODULAR_CHAR_URL = 'assets/models/office_stylized_modular.glb';

export const SKIN_PALETTE = [
  { id: 'light', color: '#f5ccb0', name: 'ขาวอมชมพู' },
  { id: 'warm', color: '#e5b28a', name: 'ผิวเหลืองอบอุ่น' },
  { id: 'tan', color: '#c68b5e', name: 'ผิวแทน' },
  { id: 'brown', color: '#8d5836', name: 'ผิวน้ำตาล' },
  { id: 'deep', color: '#5c3822', name: 'ผิวเข้ม' }
];

export const HAIR_STYLES = [
  { id: 'Hair_Pompadour', name: 'ทรงเสย' },
  { id: 'Hair_Buzz', name: 'สั้นคลีน' },
  { id: 'Hair_SidePart', name: 'ปัดข้าง' },
  { id: 'Hair_Bob', name: 'ผมบ็อบ' }
];

export const HAIR_COLORS = [
  { id: 'dark_brown', color: '#3b2416' },
  { id: 'black', color: '#1a191c' },
  { id: 'chestnut', color: '#6e3f23' },
  { id: 'blonde', color: '#c99b52' },
  { id: 'silver', color: '#8d939e' }
];

export const GLASSES_STYLES = [
  { id: 'Glasses_Sunglasses', name: 'แว่นกันแดด' },
  { id: 'Glasses_Round', name: 'แว่นตากลม' },
  { id: 'none', name: 'ไม่ใส่แว่น' }
];

export const OUTFIT_STYLES = [
  { id: 'Outfit_Suit', name: 'สูทผู้บริหาร' },
  { id: 'Outfit_ShirtTie', name: 'เชิ้ต+เนกไท' },
  { id: 'Outfit_Hoodie', name: 'แจ็คเก็ต Dev' }
];

export const OUTFIT_COLORS = [
  { id: 'navy', color: '#26467d', pants: '#1f3254' },
  { id: 'charcoal', color: '#2a2d34', pants: '#1e2024' },
  { id: 'emerald', color: '#1f6f5c', pants: '#233138' },
  { id: 'burgundy', color: '#7a283b', pants: '#25242b' },
  { id: 'amber', color: '#b85c24', pants: '#2c2f36' }
];

export function defaultAppearance() {
  return {
    skin: '#f5ccb0',
    hairStyle: 'Hair_Pompadour',
    hairColor: '#3b2416',
    glasses: 'Glasses_Sunglasses',
    outfitStyle: 'Outfit_Suit',
    outfitColor: '#26467d',
    pantsColor: '#1f3254'
  };
}

export function randomAppearance() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const outfitCol = pick(OUTFIT_COLORS);
  return {
    skin: pick(SKIN_PALETTE).color,
    hairStyle: pick(HAIR_STYLES).id,
    hairColor: pick(HAIR_COLORS).color,
    glasses: pick(GLASSES_STYLES).id,
    outfitStyle: pick(OUTFIT_STYLES).id,
    outfitColor: outfitCol.color,
    pantsColor: outfitCol.pants
  };
}

export function applyCharacterAppearance(rootObj, cfg = defaultAppearance()) {
  const config = { ...defaultAppearance(), ...cfg };
  const outfitColorObj = new THREE.Color(config.outfitColor);
  const outfitDarkObj = outfitColorObj.clone().multiplyScalar(0.72);
  const skinColorObj = new THREE.Color(config.skin);
  const hairColorObj = new THREE.Color(config.hairColor);
  const pantsColorObj = new THREE.Color(config.pantsColor || '#1f3254');

  // Toggle modular meshes by exact name prefix
  rootObj.traverse((node) => {
    const n = node.name || '';
    if (n.startsWith('Hair_')) {
      node.visible = n === config.hairStyle;
    } else if (n.startsWith('Glasses_')) {
      node.visible = config.glasses !== 'none' && n === config.glasses;
    } else if (n.startsWith('Outfit_')) {
      node.visible = n === config.outfitStyle;
    }

    if (node.isMesh && node.material) {
      // Clone materials per character instance so staff don't share colors!
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const clonedMats = mats.map((m) => {
        const cm = m.clone();
        const mn = cm.name || '';
        if (mn.includes('Mat_Skin')) {
          cm.color.copy(skinColorObj);
        } else if (mn.includes('Mat_Hair')) {
          cm.color.copy(hairColorObj);
        } else if (mn.includes('Mat_OutfitDark')) {
          cm.color.copy(outfitDarkObj);
        } else if (mn.includes('Mat_Outfit')) {
          // If ShirtTie outfit is chosen, tint sleeves crisp white!
          if (config.outfitStyle === 'Outfit_ShirtTie' && (n.startsWith('Base_Arm_'))) {
            cm.color.set('#f3f4f6');
          } else {
            cm.color.copy(outfitColorObj);
          }
        } else if (mn.includes('Mat_Pants')) {
          cm.color.copy(pantsColorObj);
        }
        return cm;
      });
      node.material = Array.isArray(node.material) ? clonedMats : clonedMats[0];
    }
  });
}
