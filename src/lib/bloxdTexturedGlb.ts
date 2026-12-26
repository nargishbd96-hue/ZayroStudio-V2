import JSZip from 'jszip';

export type BloxdModelType =
  | 'extrude'
  | 'torch_wall'
  | 'cross'
  | 'bed'
  | 'door'
  | 'trapdoor'
  | 'table'
  | 'box';

export interface AllowlistEntry {
  glbName: string;
  candidates: string[];
  modelType: BloxdModelType;
}

export interface TexturedGlbOptions {
  maxRimRes: number; // default 128
  alphaThreshold: number; // default 128
  thickness: number; // default 0.0625
  customModelType?: BloxdModelType; // used in Any-PNG mode
  useAllowlist: boolean; // true = exact Sections 2-19 allowlist matching
}

export interface TexturedGlbResultItem {
  id: string;
  glbName: string;
  sourcePngName: string;
  expectedPngName: string;
  usedFallback: boolean;
  modelType: BloxdModelType;
  width: number;
  height: number;
  triangleCount: number;
  useAlphaMask: boolean;
  glbBytes: Uint8Array;
  previewDataUrl: string;
  error?: string;
}

export interface TexturedBatchReport {
  items: TexturedGlbResultItem[];
  totalAllowlist: number;
  exportedCount: number;
  fallbacks: Array<{ glbName: string; expected: string; used: string }>;
  missing: Array<{ glbName: string; expected: string }>;
}

const COLOR_VARIANTS: ReadonlyArray<[string, string]> = [
  ['Black', 'black'],
  ['Blue', 'blue'],
  ['Brown', 'brown'],
  ['Cyan', 'cyan'],
  ['Gray', 'gray'],
  ['Green', 'green'],
  ['Light Blue', 'light_blue'],
  ['Light Gray', 'light_gray'],
  ['Lime', 'lime'],
  ['Magenta', 'magenta'],
  ['Orange', 'orange'],
  ['Pink', 'pink'],
  ['Purple', 'purple'],
  ['Red', 'red'],
  ['White', 'white'],
  ['Yellow', 'yellow'],
];

/**
 * Exact port of build_allowlist() (Sections 2-19, 424 approved .glb entries).
 * - No Fruits
 * - No Sword / Pickaxe / Axe / Tool / Bow / Arrow / Potion / Fish
 */
export function buildBloxdAllowlist(): AllowlistEntry[] {
  const items: AllowlistEntry[] = [];

  // 2. MEAT, ANIMAL/MOB DROPS, EGG & DAIRY (36)
  items.push(
    { glbName: 'Raw Beef.glb', candidates: ['raw_beef.png'], modelType: 'extrude' },
    { glbName: 'Steak.glb', candidates: ['steak.png'], modelType: 'extrude' },
    { glbName: 'Raw Porkchop.glb', candidates: ['raw_porkchop.png'], modelType: 'extrude' },
    { glbName: 'Cooked Porkchop.glb', candidates: ['cooked_porkchop.png'], modelType: 'extrude' },
    { glbName: 'Raw Mutton.glb', candidates: ['raw_mutton.png'], modelType: 'extrude' },
    { glbName: 'Cooked Mutton.glb', candidates: ['cooked_mutton.png'], modelType: 'extrude' },
    { glbName: 'Raw Venison.glb', candidates: ['raw_venison.png'], modelType: 'extrude' },
    { glbName: 'Cooked Venison.glb', candidates: ['cooked_venison.png'], modelType: 'extrude' },
    { glbName: 'chicken.glb', candidates: ['chicken.png'], modelType: 'extrude' },
    { glbName: 'john_beef.glb', candidates: ['john_beef.png'], modelType: 'extrude' },
    { glbName: 'Fish Fillet.glb', candidates: ['fish_fillet.png'], modelType: 'extrude' },
    { glbName: 'Meaty Bone.glb', candidates: ['meaty_bone.png'], modelType: 'extrude' },
    { glbName: 'Rotten Flesh.glb', candidates: ['rotten_flesh.png'], modelType: 'extrude' },
    { glbName: 'Rotten Brain.glb', candidates: ['rotten_brain.png'], modelType: 'extrude' },
    { glbName: 'Beef Stew.glb', candidates: ['beef_stew.png'], modelType: 'extrude' },
    { glbName: 'Roast Dinner.glb', candidates: ['roast_dinner.png'], modelType: 'extrude' },
    { glbName: 'Fish N Chips.glb', candidates: ['fish_n_chips.png'], modelType: 'extrude' },
    { glbName: 'sushi.glb', candidates: ['sushi.png'], modelType: 'extrude' },
    { glbName: 'egg.glb', candidates: ['egg.png'], modelType: 'extrude' },
    { glbName: 'omelette.glb', candidates: ['omelette.png'], modelType: 'extrude' },
    { glbName: "Cow's Milk.glb", candidates: ['cows_milk.png'], modelType: 'extrude' },
    { glbName: "Sheep's Milk.glb", candidates: ['sheeps_milk.png'], modelType: 'extrude' },
    { glbName: 'Cheese.glb', candidates: ['cheese.png'], modelType: 'extrude' },
    { glbName: 'Yoghurt Pot.glb', candidates: ['yoghurt_pot.png'], modelType: 'extrude' },
    { glbName: 'Bone.glb', candidates: ['bone.png'], modelType: 'extrude' },
    { glbName: 'Bone Meal.glb', candidates: ['bone_meal.png'], modelType: 'extrude' },
    { glbName: 'Bone Antlers.glb', candidates: ['bone_antlers_icon.png'], modelType: 'extrude' },
    { glbName: 'bone_antlers_model.glb', candidates: ['bone_antlers_icon.png'], modelType: 'extrude' },
    { glbName: 'Gold Antlers.glb', candidates: ['gold_antlers_icon.png'], modelType: 'extrude' },
    { glbName: 'gold_antlers_model.glb', candidates: ['gold_antlers_icon.png'], modelType: 'extrude' },
    { glbName: 'Fur.glb', candidates: ['fur.png'], modelType: 'extrude' },
    { glbName: 'Fur Chestplate.glb', candidates: ['fur_chestplate.png'], modelType: 'extrude' },
    { glbName: 'Leather.glb', candidates: ['leather.png'], modelType: 'extrude' },
    { glbName: 'Poop.glb', candidates: ['poop.png'], modelType: 'extrude' },
    { glbName: 'Golem Eye.glb', candidates: ['golem_eye.png'], modelType: 'extrude' },
    { glbName: 'Knight Heart.glb', candidates: ['knight_heart.png'], modelType: 'extrude' }
  );

  // 3. VEGETABLES, MUSHROOMS, SOUPS & COOKED DISHES (35)
  items.push(
    { glbName: 'Beetroot.glb', candidates: ['beetroot.png'], modelType: 'extrude' },
    { glbName: 'Carrot.glb', candidates: ['carrot.png'], modelType: 'extrude' },
    { glbName: 'Chili Pepper.glb', candidates: ['chili_pepper.png'], modelType: 'extrude' },
    { glbName: 'Corn.glb', candidates: ['corn.png'], modelType: 'extrude' },
    { glbName: 'lettuce.glb', candidates: ['lettuce.png'], modelType: 'extrude' },
    { glbName: 'onion.glb', candidates: ['onion.png'], modelType: 'extrude' },
    { glbName: 'Raw Potato.glb', candidates: ['raw_potato.png'], modelType: 'extrude' },
    { glbName: 'Baked Potato.glb', candidates: ['baked_potato.png'], modelType: 'extrude' },
    { glbName: 'Red Cabbage.glb', candidates: ['red_cabbage.png'], modelType: 'extrude' },
    { glbName: 'Rice.glb', candidates: ['rice.png'], modelType: 'extrude' },
    { glbName: 'tomato.glb', candidates: ['tomato.png'], modelType: 'extrude' },
    { glbName: 'Wheat.glb', candidates: ['wheat.png'], modelType: 'extrude' },
    { glbName: 'Oats.glb', candidates: ['oats.png'], modelType: 'extrude' },
    { glbName: 'Acorn.glb', candidates: ['acorn.png'], modelType: 'extrude' },
    { glbName: 'Acorn Jelly.glb', candidates: ['acorn_jelly.png'], modelType: 'extrude' },
    { glbName: 'Truffle.glb', candidates: ['truffle.png'], modelType: 'extrude' },
    { glbName: 'Truffle Oil.glb', candidates: ['truffle_oil.png'], modelType: 'extrude' },
    { glbName: 'Brown Mushroom.glb', candidates: ['brown_mushroom.png'], modelType: 'cross' },
    { glbName: 'Red Mushroom.glb', candidates: ['red_mushroom.png'], modelType: 'cross' },
    { glbName: 'Fat Brown Mushroom.glb', candidates: ['fatBrownMushroom.png'], modelType: 'cross' },
    { glbName: 'Fat Red Mushroom.glb', candidates: ['fatRedMushroom.png'], modelType: 'cross' },
    { glbName: 'glowing_mushroom.glb', candidates: ['glowing_mushroom.png'], modelType: 'cross' },
    { glbName: 'glowing_mushroom_wall.glb', candidates: ['glowing_mushroom.png'], modelType: 'torch_wall' },
    { glbName: 'Mushroom Soup.glb', candidates: ['mushroom_soup.png'], modelType: 'extrude' },
    { glbName: 'Vegetable Soup.glb', candidates: ['veg_soup.png'], modelType: 'extrude' },
    { glbName: 'Porridge.glb', candidates: ['porridge.png'], modelType: 'extrude' },
    { glbName: 'Bowl.glb', candidates: ['bowl.png'], modelType: 'extrude' },
    { glbName: 'Bowl of Rice.glb', candidates: ['bowl_of_rice.png'], modelType: 'extrude' },
    { glbName: 'Bread.glb', candidates: ['bread.png'], modelType: 'extrude' },
    { glbName: 'Cornbread.glb', candidates: ['cornbread.png'], modelType: 'extrude' },
    { glbName: 'coleslaw.glb', candidates: ['coleslaw.png'], modelType: 'extrude' },
    { glbName: 'Fried Rice.glb', candidates: ['fried_rice.png'], modelType: 'extrude' },
    { glbName: 'Pumpkin Pie.glb', candidates: ['pumpkin_pie.png'], modelType: 'extrude' },
    { glbName: 'salad.glb', candidates: ['salad.png'], modelType: 'extrude' },
    { glbName: 'Stuffed Pepper.glb', candidates: ['stuffed_pepper.png'], modelType: 'extrude' }
  );

  // 4. SEEDS, COTTON & CHILI STAGE MODELS (26)
  items.push(
    { glbName: 'Banana Seeds.glb', candidates: ['banana_seeds.png'], modelType: 'extrude' },
    { glbName: 'Beetroot Seeds.glb', candidates: ['beetroot_seeds.png'], modelType: 'extrude' },
    { glbName: 'Carrot Seeds.glb', candidates: ['carrot_seeds.png'], modelType: 'extrude' },
    { glbName: 'Chili Pepper Seeds.glb', candidates: ['chili_pepper_seeds.png'], modelType: 'extrude' },
    { glbName: 'Corn Seeds.glb', candidates: ['corn_seeds.png'], modelType: 'extrude' },
    { glbName: 'Cotton Seeds.glb', candidates: ['cotton_seeds.png'], modelType: 'extrude' },
    { glbName: 'Cotton.glb', candidates: ['cotton.png'], modelType: 'extrude' },
    { glbName: 'Melon Seeds.glb', candidates: ['melon_seeds.png'], modelType: 'extrude' },
    { glbName: 'Potato Seeds.glb', candidates: ['potato_seeds.png'], modelType: 'extrude' },
    { glbName: 'Pumpkin Seeds.glb', candidates: ['pumpkin_seeds.png'], modelType: 'extrude' },
    { glbName: 'Rice Seeds.glb', candidates: ['rice_seeds.png'], modelType: 'extrude' },
    { glbName: 'Watermelon Seeds.glb', candidates: ['watermelon_seeds.png'], modelType: 'extrude' },
    { glbName: 'Wheat Seeds.glb', candidates: ['wheat_seeds.png'], modelType: 'extrude' }
  );
  for (let s = 0; s < 6; s++) {
    items.push({
      glbName: `chili_pepper_stage${s}_model.glb`,
      candidates: [`chili_pepper_stage${s}.png`, 'chili_pepper.png', 'chili_pepper_seeds.png'],
      modelType: 'cross',
    });
    items.push({
      glbName: `chili_pepper_stage${s}_lava_model.glb`,
      candidates: [`chili_pepper_stage${s}_lava.png`, `chili_pepper_stage${s}.png`, 'chili_pepper.png'],
      modelType: 'cross',
    });
  }
  items.push({
    glbName: 'chili_pepper_stage6_lava_model.glb',
    candidates: ['chili_pepper_stage6_lava.png', 'chili_pepper_stage6.png', 'chili_pepper.png'],
    modelType: 'cross',
  });

  // 5. SAPLINGS (12)
  for (const wood of [
    'Aspen', 'Cedar', 'Cherry', 'Elm', 'Jungle', 'Mango',
    'Maple', 'Palm', 'Pear', 'Pine', 'Plum', 'Spectral',
  ]) {
    items.push({
      glbName: `${wood} Sapling.glb`,
      candidates: [`${wood.toLowerCase()}_sapling.png`],
      modelType: 'cross',
    });
  }

  // 6. MINERALS & MOONSTONE ORB (18)
  items.push(
    { glbName: 'Coal.glb', candidates: ['coal.png'], modelType: 'extrude' },
    { glbName: 'Raw Iron.glb', candidates: ['raw_iron.png'], modelType: 'extrude' },
    { glbName: 'Iron Bar.glb', candidates: ['iron_ingot.png'], modelType: 'extrude' },
    { glbName: 'Iron Fragment.glb', candidates: ['iron_fragment.png'], modelType: 'extrude' },
    { glbName: 'Iron Trophy.glb', candidates: ['iron_trophy.png'], modelType: 'extrude' },
    { glbName: 'Raw Gold.glb', candidates: ['raw_gold.png'], modelType: 'extrude' },
    { glbName: 'Gold Bar.glb', candidates: ['gold_ingot.png'], modelType: 'extrude' },
    { glbName: 'Gold Fragment.glb', candidates: ['gold_fragment.png'], modelType: 'extrude' },
    { glbName: 'Gold Coin.glb', candidates: ['gold_coin.png'], modelType: 'extrude' },
    { glbName: 'Gold Trophy.glb', candidates: ['gold_trophy.png'], modelType: 'extrude' },
    { glbName: 'Diamond.glb', candidates: ['diamond.png'], modelType: 'extrude' },
    { glbName: 'Diamond Fragment.glb', candidates: ['diamond_fragment.png'], modelType: 'extrude' },
    { glbName: 'Diamond Trophy.glb', candidates: ['diamond_trophy.png'], modelType: 'extrude' },
    { glbName: 'Moonstone.glb', candidates: ['moonstone.png'], modelType: 'extrude' },
    { glbName: 'Moonstone Fragment.glb', candidates: ['moonstone_fragment.png'], modelType: 'extrude' },
    { glbName: 'Moonstone Orb.glb', candidates: ['moonstone_orb.png'], modelType: 'extrude' },
    { glbName: 'Moonstone Trophy.glb', candidates: ['moonstone_trophy.png'], modelType: 'extrude' },
    { glbName: 'crystal.glb', candidates: ['crystal.png'], modelType: 'extrude' }
  );

  // 7. GRASSES (NON-BLOCK), FERNS, VINES & FLOWERS (23)
  items.push(
    { glbName: 'Grass.glb', candidates: ['tallgrass.png'], modelType: 'cross' },
    { glbName: 'Tall Grass.glb', candidates: ['tall_grass_bottom.png', 'tallgrass.png'], modelType: 'cross' },
    { glbName: 'Jungle Tall Grass.glb', candidates: ['jungle_tall_grass_bottom.png', 'tallgrass.png'], modelType: 'cross' },
    { glbName: 'Pine Grass.glb', candidates: ['pine_grass.png'], modelType: 'cross' },
    { glbName: 'Spectral Grass.glb', candidates: ['spectral_grass.png'], modelType: 'cross' },
    { glbName: 'Pine Fern.glb', candidates: ['pine_fern.png'], modelType: 'cross' },
    { glbName: 'Autumn Fern.glb', candidates: ['autumn_fern.png'], modelType: 'cross' },
    { glbName: 'Vines.glb', candidates: ['vine.png', 'vine_coloured.png'], modelType: 'cross' },
    { glbName: 'Allium.glb', candidates: ['allium.png'], modelType: 'cross' },
    { glbName: 'Azure Bluet.glb', candidates: ['azure_bluet.png'], modelType: 'cross' },
    { glbName: 'Bluebell.glb', candidates: ['bluebell.png', 'blue_orchid.png'], modelType: 'cross' },
    { glbName: 'Daisy.glb', candidates: ['oxeye_daisy.png'], modelType: 'cross' },
    { glbName: 'Dandelion.glb', candidates: ['dandelion.png'], modelType: 'cross' },
    { glbName: 'Forget-me-not.glb', candidates: ['forget_me_not.png', 'cornflower.png'], modelType: 'cross' },
    { glbName: 'Lily of the Valley.glb', candidates: ['lily_of_the_valley.png'], modelType: 'cross' },
    { glbName: 'Orange Tulip.glb', candidates: ['orange_tulip.png'], modelType: 'cross' },
    { glbName: 'Pink Tulip.glb', candidates: ['pink_tulip.png'], modelType: 'cross' },
    { glbName: 'Poppy.glb', candidates: ['poppy.png'], modelType: 'cross' },
    { glbName: 'Red Tulip.glb', candidates: ['red_tulip.png'], modelType: 'cross' },
    { glbName: 'Shadow Rose.glb', candidates: ['shadow_rose.png'], modelType: 'cross' },
    { glbName: 'Shadowthorn Rose.glb', candidates: ['shadowthorn_rose.png', 'shadow_rose.png'], modelType: 'cross' },
    { glbName: 'White Tulip.glb', candidates: ['white_tulip.png'], modelType: 'cross' },
    { glbName: 'Wither Rose.glb', candidates: ['wither_rose.png'], modelType: 'cross' }
  );

  // 8. TORCHES — FLOOR, LOWERCASE & WALL (50)
  items.push(
    { glbName: 'Torch.glb', candidates: ['torch.png'], modelType: 'extrude' },
    { glbName: 'torch_wall.glb', candidates: ['torch.png'], modelType: 'torch_wall' }
  );
  for (const [cname, cfile] of COLOR_VARIANTS) {
    items.push(
      { glbName: `${cname} Torch.glb`, candidates: [`torch_${cfile}.png`], modelType: 'extrude' },
      { glbName: `torch_${cfile}.glb`, candidates: [`torch_${cfile}.png`], modelType: 'extrude' },
      { glbName: `torch_wall_${cfile}.glb`, candidates: [`torch_${cfile}.png`], modelType: 'torch_wall' }
    );
  }

  // 9. WORK BENCHES / TABLES (8)
  items.push(
    { glbName: 'Alchemy Table.glb', candidates: ['alchemy_table.png', 'potion_table.png'], modelType: 'table' },
    { glbName: 'Potion Table.glb', candidates: ['potion_table.png'], modelType: 'table' },
    { glbName: 'Salvaging Table.glb', candidates: ['salvaging_table.png'], modelType: 'table' },
    { glbName: 'Wood Enchanting Table.glb', candidates: ['wood_enchanting_table.png'], modelType: 'table' },
    { glbName: 'Stone Enchanting Table.glb', candidates: ['stone_enchanting_table.png'], modelType: 'table' },
    { glbName: 'Iron Enchanting Table.glb', candidates: ['iron_enchanting_table.png'], modelType: 'table' },
    { glbName: 'Gold Enchanting Table.glb', candidates: ['gold_enchanting_table.png'], modelType: 'table' },
    { glbName: 'Diamond Enchanting Table.glb', candidates: ['diamond_enchanting_table.png'], modelType: 'table' }
  );

  // 10. DOORS & DOOR TOPS (24)
  for (const wood of [
    'Aspen', 'Cedar', 'Cherry', 'Elm', 'Jungle', 'Mango',
    'Maple', 'Palm', 'Pear', 'Pine', 'Plum', 'Spectral',
  ]) {
    const wl = wood.toLowerCase();
    items.push(
      { glbName: `${wood} Door.glb`, candidates: [`${wl}_door_bottom.png`, `${wl}_door.png`], modelType: 'door' },
      { glbName: `_${wood} Door Top.glb`, candidates: [`${wl}_door_top.png`, `${wl}_door.png`], modelType: 'door' }
    );
  }

  // 11. TRAPDOORS (15)
  for (const td of [
    'Aspen', 'Cedar', 'Cherry', 'Crimson', 'Elm', 'Iron', 'Jungle', 'Mango',
    'Maple', 'Palm', 'Pear', 'Pine', 'Plum', 'Spectral', 'Warped',
  ]) {
    items.push({
      glbName: `${td} Trapdoor.glb`,
      candidates: [`${td.toLowerCase()}_trapdoor.png`],
      modelType: 'trapdoor',
    });
  }

  // 12. NET & COBWEB (2)
  items.push(
    { glbName: 'Net.glb', candidates: ['net.png'], modelType: 'extrude' },
    { glbName: 'Cobweb.glb', candidates: ['cobweb.png'], modelType: 'cross' }
  );

  // 13. SPIKES & TIMED SPIKE BOMB (17)
  for (const tier of ['Wood', 'Stone', 'Iron', 'Gold', 'Diamond', 'Kill']) {
    const tl = tier.toLowerCase();
    items.push(
      { glbName: `${tier} Spikes.glb`, candidates: [`spikes_${tl}.png`], modelType: 'cross' },
      { glbName: `Spikes_${tier}.glb`, candidates: [`spikes_${tl}.png`], modelType: 'cross' }
    );
  }
  items.push(
    { glbName: 'Timed Spike Bomb.glb', candidates: ['timed_spike_bomb.png'], modelType: 'extrude' },
    { glbName: 'Timed Spike Bomb Block.glb', candidates: ['timed_spike_bomb.png'], modelType: 'box' },
    { glbName: 'Timed Spike Bombmetacharging2.glb', candidates: ['timed_spike_bomb_charging_2.png'], modelType: 'extrude' },
    { glbName: 'Timed Spike Bombmetacharging3.glb', candidates: ['timed_spike_bomb_charging_3.png'], modelType: 'extrude' },
    { glbName: 'Timed Spike Bombmetacharging4.glb', candidates: ['timed_spike_bomb_charging_4.png'], modelType: 'extrude' }
  );

  // 14. BEDS, STRONGBEDS & HEAD PARTS (66)
  items.push({ glbName: 'Leaf Bed.glb', candidates: ['leaf_bed.png'], modelType: 'bed' });
  for (const [cname, cfile] of COLOR_VARIANTS) {
    items.push(
      { glbName: `${cname} Bed.glb`, candidates: [`${cfile}_bed.png`], modelType: 'bed' },
      { glbName: `_${cname} Bed Head.glb`, candidates: [`${cfile}_bed.png`], modelType: 'bed' },
      { glbName: `${cname} Strongbed.glb`, candidates: [`${cfile}_strongbed.png`], modelType: 'bed' },
      { glbName: `_${cname} Strongbed Head.glb`, candidates: [`${cfile}_strongbed.png`], modelType: 'bed' }
    );
  }
  items.push({ glbName: 'Puple Strongbed.glb', candidates: ['purple_strongbed.png'], modelType: 'bed' });

  // 15. BOATS (4)
  items.push(
    { glbName: 'Boat.glb', candidates: ['oak_boat.png'], modelType: 'extrude' },
    { glbName: 'Boat Item.glb', candidates: ['oak_boat.png'], modelType: 'extrude' },
    { glbName: 'Obsidian Boat.glb', candidates: ['obsidian_boat.png'], modelType: 'extrude' },
    { glbName: 'Obsidian Boat Item.glb', candidates: ['obsidian_boat.png'], modelType: 'extrude' }
  );

  // 16. BUCKETS (3)
  items.push(
    { glbName: 'Bucket.glb', candidates: ['bucket.png'], modelType: 'extrude' },
    { glbName: 'Water Bucket.glb', candidates: ['water_bucket.png'], modelType: 'extrude' },
    { glbName: 'Lava Bucket.glb', candidates: ['lava_bucket.png'], modelType: 'extrude' }
  );

  // 17. HANG GLIDERS (9)
  items.push(
    { glbName: 'Hang Glider.glb', candidates: ['hang_glider.png'], modelType: 'extrude' },
    { glbName: 'Wood Hang Glider.glb', candidates: ['hang_glider.png'], modelType: 'extrude' },
    { glbName: 'Wood Hang Glider Item.glb', candidates: ['hang_glider.png'], modelType: 'extrude' },
    { glbName: 'Iron Hang Glider.glb', candidates: ['hang_glider_iron.png'], modelType: 'extrude' },
    { glbName: 'Iron Hang Glider Item.glb', candidates: ['hang_glider_iron.png'], modelType: 'extrude' },
    { glbName: 'Gold Hang Glider.glb', candidates: ['hang_glider_gold.png'], modelType: 'extrude' },
    { glbName: 'Gold Hang Glider Item.glb', candidates: ['hang_glider_gold.png'], modelType: 'extrude' },
    { glbName: 'Diamond Hang Glider.glb', candidates: ['hang_glider_diamond.png'], modelType: 'extrude' },
    { glbName: 'Diamond Hang Glider Item.glb', candidates: ['hang_glider_diamond.png'], modelType: 'extrude' }
  );

  // 18. FIREBALL & ICEBALL (2)
  items.push(
    { glbName: 'Fireball.glb', candidates: ['fireball.png'], modelType: 'extrude' },
    { glbName: 'Iceball.glb', candidates: ['iceball.png'], modelType: 'extrude' }
  );

  // 19. GUNS, LAUNCHERS, AMMO & PAINTBALL GUNS (74)
  items.push(
    { glbName: 'AK-47.glb', candidates: ['AK-47.png'], modelType: 'extrude' },
    { glbName: 'AWP.glb', candidates: ['AWP.png'], modelType: 'extrude' },
    { glbName: 'Block-19.glb', candidates: ['Block-19.png'], modelType: 'extrude' },
    { glbName: 'Deagle.glb', candidates: ['Deagle.png'], modelType: 'extrude' },
    { glbName: 'DMR.glb', candidates: ['DMR.png'], modelType: 'extrude' },
    { glbName: 'Double Barrel.glb', candidates: ['Double-barreled.png'], modelType: 'extrude' },
    { glbName: 'FMR.glb', candidates: ['FMR.png'], modelType: 'extrude' },
    { glbName: 'GPMG.glb', candidates: ['GPMG.png'], modelType: 'extrude' },
    { glbName: 'Grenade Launcher.glb', candidates: ['grenade_launcher.png'], modelType: 'extrude' },
    { glbName: 'M16.glb', candidates: ['M16.png'], modelType: 'extrude' },
    { glbName: 'M1911.glb', candidates: ['M1911.png'], modelType: 'extrude' },
    { glbName: 'Mini Izu.glb', candidates: ['Mini Izu.png'], modelType: 'extrude' },
    { glbName: 'Minigun.glb', candidates: ['Minigun.png'], modelType: 'extrude' },
    { glbName: 'MP40.glb', candidates: ['MP40.png'], modelType: 'extrude' },
    { glbName: 'Obby RPG.glb', candidates: ['obby_rpg.png', 'rpg.png'], modelType: 'extrude' },
    { glbName: 'One Shot Pistol.glb', candidates: ['one_shot_pistol.png', 'Deagle.png'], modelType: 'extrude' },
    { glbName: 'RPG.glb', candidates: ['rpg.png'], modelType: 'extrude' },
    { glbName: 'SKAR.glb', candidates: ['SKAR.png'], modelType: 'extrude' },
    { glbName: 'Striker-12.glb', candidates: ['Striker-12.png'], modelType: 'extrude' },
    { glbName: 'Super RPG.glb', candidates: ['super_rpg.png'], modelType: 'extrude' },
    { glbName: 'TAR-21.glb', candidates: ['TAR-21.png'], modelType: 'extrude' },
    { glbName: 'VSR.glb', candidates: ['VSR.png'], modelType: 'extrude' },
    { glbName: 'Winchester.glb', candidates: ['winchester.png', 'Double-barreled.png'], modelType: 'extrude' },
    { glbName: 'Ammo.glb', candidates: ['ammo.png'], modelType: 'extrude' },
    { glbName: 'Bullet.glb', candidates: ['ammo.png'], modelType: 'extrude' },
    { glbName: 'Rocket.glb', candidates: ['rocket.png'], modelType: 'extrude' }
  );
  for (const [cname, cfile] of COLOR_VARIANTS) {
    items.push(
      { glbName: `${cname} Paintball Gun.glb`, candidates: [`${cfile}_paintball_gun.png`], modelType: 'extrude' },
      { glbName: `${cname} Heavy Paintball Gun.glb`, candidates: [`${cfile}_heavy_paintball_gun.png`], modelType: 'extrude' },
      { glbName: `${cname} Paintball.glb`, candidates: [`${cfile}_paintball.png`], modelType: 'extrude' }
    );
  }

  return items;
}

// ================================================================
// MESH BUILDERS (CCW OUTWARD NORMALS, Y-UP)
// ================================================================
class MeshBuilder {
  pos: number[] = [];
  norm: number[] = [];
  uv: number[] = [];
  idx: number[] = [];

  addQuad(
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    u0: [number, number],
    u1: [number, number],
    u2: [number, number],
    u3: [number, number]
  ): void {
    const base = this.pos.length / 3;
    this.pos.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2]
    );
    for (let i = 0; i < 4; i++) {
      this.norm.push(n[0], n[1], n[2]);
    }
    this.uv.push(
      u0[0], u0[1],
      u1[0], u1[1],
      u2[0], u2[1],
      u3[0], u3[1]
    );
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  tiltX(angleDeg: number, pivot: [number, number, number] = [0.0, 0.25, 0.0]): void {
    const a = (angleDeg * Math.PI) / 180;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const [, py, pz] = pivot;
    for (let i = 0; i < this.pos.length; i += 3) {
      const dy = this.pos[i + 1] - py;
      const dz = this.pos[i + 2] - pz;
      this.pos[i + 1] = py + dy * ca - dz * sa;
      this.pos[i + 2] = pz + dy * sa + dz * ca;
    }
    for (let i = 0; i < this.norm.length; i += 3) {
      const ny = this.norm[i + 1];
      const nz = this.norm[i + 2];
      this.norm[i + 1] = ny * ca - nz * sa;
      this.norm[i + 2] = ny * sa + nz * ca;
    }
  }
}

export function makeBoxMesh(sx: number, sy: number, sz: number, yBase = 0.0): MeshBuilder {
  const mb = new MeshBuilder();
  const hx = sx / 2.0;
  const hz = sz / 2.0;
  const y0 = yBase;
  const y1 = yBase + sy;
  const u0: [number, number] = [0.0, 1.0];
  const u1: [number, number] = [1.0, 1.0];
  const u2: [number, number] = [1.0, 0.0];
  const u3: [number, number] = [0.0, 0.0];
  // +Z front
  mb.addQuad([-hx, y0, hz], [hx, y0, hz], [hx, y1, hz], [-hx, y1, hz], [0, 0, 1], u0, u1, u2, u3);
  // -Z back
  mb.addQuad([hx, y0, -hz], [-hx, y0, -hz], [-hx, y1, -hz], [hx, y1, -hz], [0, 0, -1], u0, u1, u2, u3);
  // -X left
  mb.addQuad([-hx, y0, -hz], [-hx, y0, hz], [-hx, y1, hz], [-hx, y1, -hz], [-1, 0, 0], u0, u1, u2, u3);
  // +X right
  mb.addQuad([hx, y0, hz], [hx, y0, -hz], [hx, y1, -hz], [hx, y1, hz], [1, 0, 0], u0, u1, u2, u3);
  // +Y top
  mb.addQuad([-hx, y1, hz], [hx, y1, hz], [hx, y1, -hz], [-hx, y1, -hz], [0, 1, 0], u0, u1, u2, u3);
  // -Y bottom
  mb.addQuad([-hx, y0, -hz], [hx, y0, -hz], [hx, y0, hz], [-hx, y0, hz], [0, -1, 0], u0, u1, u2, u3);
  return mb;
}

export function makeCrossMesh(): MeshBuilder {
  const mb = new MeshBuilder();
  const d = 0.5 / Math.sqrt(2.0);
  const n1: [number, number, number] = [0.7071068, 0.0, 0.7071068];
  const n2: [number, number, number] = [-0.7071068, 0.0, 0.7071068];
  const u0: [number, number] = [0.0, 1.0];
  const u1: [number, number] = [1.0, 1.0];
  const u2: [number, number] = [1.0, 0.0];
  const u3: [number, number] = [0.0, 0.0];
  mb.addQuad([-d, 0.0, -d], [d, 0.0, d], [d, 1.0, d], [-d, 1.0, -d], n1, u0, u1, u2, u3);
  mb.addQuad([d, 0.0, -d], [-d, 0.0, d], [-d, 1.0, d], [d, 1.0, -d], n2, u0, u1, u2, u3);
  return mb;
}

/**
 * Exact port of make_extruded_item():
 * - Full-resolution sharp front (+Z) & back (-Z) quads
 * - 3D outer side rim for exposed opaque pixels (sampled up to maxRimRes)
 * - Optional 22.5° wall torch X-tilt around pivot (0, 0.25, 0)
 */
export function makeExtrudedItemMesh(
  rimRgba: Uint8ClampedArray,
  rw: number,
  rh: number,
  fullW: number,
  fullH: number,
  thickness = 0.0625,
  alphaThreshold = 128,
  tiltWall = false
): MeshBuilder {
  const aspect = fullH > 0 ? fullW / fullH : 1.0;
  const hx = aspect / 2.0;
  const hz = thickness / 2.0;

  const mb = new MeshBuilder();
  // Front (+Z) & Back (-Z) full-res quads
  mb.addQuad(
    [-hx, 0.0, hz], [hx, 0.0, hz], [hx, 1.0, hz], [-hx, 1.0, hz],
    [0, 0, 1], [0.0, 1.0], [1.0, 1.0], [1.0, 0.0], [0.0, 0.0]
  );
  mb.addQuad(
    [hx, 0.0, -hz], [-hx, 0.0, -hz], [-hx, 1.0, -hz], [hx, 1.0, -hz],
    [0, 0, -1], [0.0, 1.0], [1.0, 1.0], [1.0, 0.0], [0.0, 0.0]
  );

  const solid = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= rw || y >= rh) return false;
    return rimRgba[(y * rw + x) * 4 + 3] >= alphaThreshold;
  };

  for (let y = 0; y < rh; y++) {
    const yTop = 1.0 - y / rh;
    const yBot = 1.0 - (y + 1) / rh;
    const vc = (y + 0.5) / rh;
    for (let x = 0; x < rw; x++) {
      if (!solid(x, y)) continue;
      const x0 = -hx + (x / rw) * aspect;
      const x1 = -hx + ((x + 1) / rw) * aspect;
      const uc = (x + 0.5) / rw;
      const cuv: [number, number] = [uc, vc];

      // Left (-X)
      if (!solid(x - 1, y)) {
        mb.addQuad(
          [x0, yBot, -hz], [x0, yBot, hz], [x0, yTop, hz], [x0, yTop, -hz],
          [-1, 0, 0], cuv, cuv, cuv, cuv
        );
      }
      // Right (+X)
      if (!solid(x + 1, y)) {
        mb.addQuad(
          [x1, yBot, hz], [x1, yBot, -hz], [x1, yTop, -hz], [x1, yTop, hz],
          [1, 0, 0], cuv, cuv, cuv, cuv
        );
      }
      // Top (+Y)
      if (!solid(x, y - 1)) {
        mb.addQuad(
          [x0, yTop, hz], [x1, yTop, hz], [x1, yTop, -hz], [x0, yTop, -hz],
          [0, 1, 0], cuv, cuv, cuv, cuv
        );
      }
      // Bottom (-Y)
      if (!solid(x, y + 1)) {
        mb.addQuad(
          [x0, yBot, -hz], [x1, yBot, -hz], [x1, yBot, hz], [x0, yBot, hz],
          [0, -1, 0], cuv, cuv, cuv, cuv
        );
      }
    }
  }

  if (tiltWall) {
    mb.tiltX(22.5, [0.0, 0.25, 0.0]);
  }
  return mb;
}

function pad4(n: number): number {
  const rem = n % 4;
  return rem === 0 ? n : n + (4 - rem);
}

/**
 * Exact pure-JS port of write_glb():
 * - 1 PBR material with embedded full-resolution PNG texture
 * - NEAREST sampler (9728), CLAMP_TO_EDGE (33071)
 * - doubleSided: true, metallicFactor: 0.0, roughnessFactor: 0.85
 * - Conditional alphaMode: "MASK", alphaCutoff: 0.5
 * - NO COLOR_0 attribute
 */
export function packTexturedGlb(
  mb: MeshBuilder,
  pngBytes: Uint8Array,
  useAlphaMask: boolean
): Uint8Array {
  const chunks: Uint8Array[] = [];
  let cursor = 0;
  const bufferViews: Array<{ buffer: number; byteOffset: number; byteLength: number; target?: number }> = [];

  const appendBv = (raw: Uint8Array, target?: number): number => {
    const offset = cursor;
    const padded = pad4(raw.byteLength);
    if (padded > raw.byteLength) {
      const buf = new Uint8Array(padded);
      buf.set(raw);
      chunks.push(buf);
    } else {
      chunks.push(raw);
    }
    cursor += padded;
    const bv: { buffer: number; byteOffset: number; byteLength: number; target?: number } = {
      buffer: 0,
      byteOffset: offset,
      byteLength: raw.byteLength,
    };
    if (target !== undefined) bv.target = target;
    bufferViews.push(bv);
    return bufferViews.length - 1;
  };

  const posArr = new Float32Array(mb.pos);
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < posArr.length; i += 3) {
    const x = posArr[i];
    const y = posArr[i + 1];
    const z = posArr[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  const bvPos = appendBv(new Uint8Array(posArr.buffer, posArr.byteOffset, posArr.byteLength), 34962);
  const normArr = new Float32Array(mb.norm);
  const bvNorm = appendBv(new Uint8Array(normArr.buffer, normArr.byteOffset, normArr.byteLength), 34962);
  const uvArr = new Float32Array(mb.uv);
  const bvUv = appendBv(new Uint8Array(uvArr.buffer, uvArr.byteOffset, uvArr.byteLength), 34962);
  const idxArr = new Uint32Array(mb.idx);
  const bvIdx = appendBv(new Uint8Array(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength), 34963);
  const bvImg = appendBv(pngBytes);

  const mat: Record<string, unknown> = {
    name: 'Material',
    pbrMetallicRoughness: {
      baseColorTexture: { index: 0 },
      metallicFactor: 0.0,
      roughnessFactor: 0.85,
    },
    doubleSided: true,
  };
  if (useAlphaMask) {
    mat.alphaMode = 'MASK';
    mat.alphaCutoff = 0.5;
  }

  const gltf = {
    asset: { version: '2.0', generator: 'Bloxd Minecraft-Style GLB Generator' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
            indices: 3,
            material: 0,
          },
        ],
      },
    ],
    materials: [mat],
    textures: [{ sampler: 0, source: 0 }],
    samplers: [
      {
        magFilter: 9728, // NEAREST
        minFilter: 9728, // NEAREST
        wrapS: 33071, // CLAMP_TO_EDGE
        wrapT: 33071, // CLAMP_TO_EDGE
      },
    ],
    images: [{ bufferView: bvImg, mimeType: 'image/png' }],
    accessors: [
      {
        bufferView: bvPos,
        componentType: 5126,
        count: posArr.length / 3,
        type: 'VEC3',
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      },
      {
        bufferView: bvNorm,
        componentType: 5126,
        count: normArr.length / 3,
        type: 'VEC3',
      },
      {
        bufferView: bvUv,
        componentType: 5126,
        count: uvArr.length / 2,
        type: 'VEC2',
      },
      {
        bufferView: bvIdx,
        componentType: 5125,
        count: idxArr.length,
        type: 'SCALAR',
      },
    ],
    bufferViews,
    buffers: [{ byteLength: cursor }],
  };

  const encoder = new TextEncoder();
  const rawJson = encoder.encode(JSON.stringify(gltf));
  const paddedJsonLen = pad4(rawJson.byteLength);
  const jsonBytes = new Uint8Array(paddedJsonLen);
  jsonBytes.set(rawJson);
  for (let i = rawJson.byteLength; i < paddedJsonLen; i++) {
    jsonBytes[i] = 0x20; // space pad
  }

  const binBytes = new Uint8Array(cursor);
  let writeAt = 0;
  for (const c of chunks) {
    binBytes.set(c, writeAt);
    writeAt += c.byteLength;
  }

  const totalLen = 12 + 8 + paddedJsonLen + 8 + cursor;
  const outBuf = new ArrayBuffer(totalLen);
  const view = new DataView(outBuf);
  const out = new Uint8Array(outBuf);

  // Header
  view.setUint32(0, 0x46546c67, true); // 'glTF'
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);

  // JSON chunk
  view.setUint32(12, paddedJsonLen, true);
  view.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.set(jsonBytes, 20);

  // BIN chunk
  const binStart = 20 + paddedJsonLen;
  view.setUint32(binStart, cursor, true);
  view.setUint32(binStart + 4, 0x004e4942, true); // 'BIN\0'
  out.set(binBytes, binStart + 8);

  return out;
}

function buildMeshForType(
  modelType: BloxdModelType,
  rimRgba: Uint8ClampedArray,
  rw: number,
  rh: number,
  fullW: number,
  fullH: number,
  thickness: number,
  alphaThreshold: number
): MeshBuilder {
  switch (modelType) {
    case 'extrude':
      return makeExtrudedItemMesh(rimRgba, rw, rh, fullW, fullH, thickness, alphaThreshold, false);
    case 'torch_wall':
      return makeExtrudedItemMesh(rimRgba, rw, rh, fullW, fullH, thickness, alphaThreshold, true);
    case 'cross':
      return makeCrossMesh();
    case 'bed':
      return makeBoxMesh(1.0, 0.5625, 1.0, 0.0);
    case 'door':
      return makeBoxMesh(1.0, 1.0, 0.1875, 0.0);
    case 'trapdoor':
      return makeBoxMesh(1.0, 0.1875, 1.0, 0.0);
    case 'table':
      return makeBoxMesh(1.0, 0.75, 1.0, 0.0);
    case 'box':
      return makeBoxMesh(1.0, 1.0, 1.0, 0.0);
  }
}

interface DecodedPngData {
  pngBytes: Uint8Array;
  width: number;
  height: number;
  rimRgba: Uint8ClampedArray;
  rimW: number;
  rimH: number;
  hasTransparency: boolean;
  previewDataUrl: string;
}

async function decodePngFile(file: File, maxRimRes: number): Promise<DecodedPngData> {
  const rawBuffer = await file.arrayBuffer();
  const rawBytes = new Uint8Array(rawBuffer);
  const blobUrl = URL.createObjectURL(new Blob([rawBytes], { type: 'image/png' }));

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode ${file.name}`));
      el.src = blobUrl;
    });

    const fullW = img.naturalWidth || img.width;
    const fullH = img.naturalHeight || img.height;

    // Transparency check at capped size (or full size if <= 512px) for fast reliable detection
    const checkScale = Math.max(fullW, fullH) > 512 ? 512 / Math.max(fullW, fullH) : 1;
    const checkW = Math.max(1, Math.round(fullW * checkScale));
    const checkH = Math.max(1, Math.round(fullH * checkScale));
    const checkCanvas = document.createElement('canvas');
    checkCanvas.width = checkW;
    checkCanvas.height = checkH;
    const checkCtx = checkCanvas.getContext('2d', { willReadFrequently: true });
    if (!checkCtx) throw new Error('Canvas 2D context is unavailable.');
    checkCtx.imageSmoothingEnabled = false;
    checkCtx.drawImage(img, 0, 0, checkW, checkH);
    const checkData = checkCtx.getImageData(0, 0, checkW, checkH).data;
    let minAlpha = 255;
    for (let i = 3; i < checkData.length; i += 4) {
      if (checkData[i] < minAlpha) {
        minAlpha = checkData[i];
        if (minAlpha < 250) break;
      }
    }
    const hasTransparency = minAlpha < 250;

    // Downsample only for side-rim mesh generation if > maxRimRes
    let rimW = fullW;
    let rimH = fullH;
    let rimRgba: Uint8ClampedArray;
    if (Math.max(fullW, fullH) > maxRimRes) {
      const s = maxRimRes / Math.max(fullW, fullH);
      rimW = Math.max(1, Math.round(fullW * s));
      rimH = Math.max(1, Math.round(fullH * s));
      const rimCanvas = document.createElement('canvas');
      rimCanvas.width = rimW;
      rimCanvas.height = rimH;
      const rimCtx = rimCanvas.getContext('2d', { willReadFrequently: true });
      if (!rimCtx) throw new Error('Canvas 2D context is unavailable.');
      rimCtx.imageSmoothingEnabled = false;
      rimCtx.drawImage(img, 0, 0, rimW, rimH);
      rimRgba = rimCtx.getImageData(0, 0, rimW, rimH).data;
    } else if (checkW === fullW && checkH === fullH) {
      rimRgba = checkData;
    } else {
      const rimCanvas = document.createElement('canvas');
      rimCanvas.width = fullW;
      rimCanvas.height = fullH;
      const rimCtx = rimCanvas.getContext('2d', { willReadFrequently: true });
      if (!rimCtx) throw new Error('Canvas 2D context is unavailable.');
      rimCtx.imageSmoothingEnabled = false;
      rimCtx.drawImage(img, 0, 0, fullW, fullH);
      rimRgba = rimCtx.getImageData(0, 0, fullW, fullH).data;
    }

    // Small crisp thumbnail preview for UI table
    const thumbCanvas = document.createElement('canvas');
    const thumbMax = 64;
    const tScale = Math.max(fullW, fullH) > thumbMax ? thumbMax / Math.max(fullW, fullH) : 1;
    thumbCanvas.width = Math.max(1, Math.round(fullW * tScale));
    thumbCanvas.height = Math.max(1, Math.round(fullH * tScale));
    const tCtx = thumbCanvas.getContext('2d');
    if (tCtx) {
      tCtx.imageSmoothingEnabled = false;
      tCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
    }

    return {
      pngBytes: rawBytes,
      width: fullW,
      height: fullH,
      rimRgba,
      rimW,
      rimH,
      hasTransparency,
      previewDataUrl: thumbCanvas.toDataURL('image/png'),
    };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export async function runTexturedGlbBatch(
  files: File[],
  options: TexturedGlbOptions,
  onProgress?: (current: number, total: number, label: string) => void
): Promise<TexturedBatchReport> {
  const pngFiles = files.filter((f) => f.name.toLowerCase().endsWith('.png'));
  const decodedCache = new Map<string, DecodedPngData>();

  const getDecoded = async (file: File): Promise<DecodedPngData> => {
    const key = `${file.name}::${file.size}::${file.lastModified}`;
    const existing = decodedCache.get(key);
    if (existing) return existing;
    const decoded = await decodePngFile(file, options.maxRimRes);
    decodedCache.set(key, decoded);
    return decoded;
  };

  if (options.useAllowlist) {
    const exactMap = new Map<string, File>();
    const lowerMap = new Map<string, File>();
    for (const f of pngFiles) {
      exactMap.set(f.name, f);
      lowerMap.set(f.name.toLowerCase(), f);
    }

    const allowlist = buildBloxdAllowlist();
    const items: TexturedGlbResultItem[] = [];
    const fallbacks: Array<{ glbName: string; expected: string; used: string }> = [];
    const missing: Array<{ glbName: string; expected: string }> = [];

    for (let i = 0; i < allowlist.length; i++) {
      const entry = allowlist[i];
      let chosen: File | undefined;
      let usedFallback = false;

      for (let c = 0; c < entry.candidates.length; c++) {
        const cand = entry.candidates[c];
        chosen = exactMap.get(cand) || lowerMap.get(cand.toLowerCase());
        if (chosen) {
          if (c > 0) {
            usedFallback = true;
            fallbacks.push({
              glbName: entry.glbName,
              expected: entry.candidates[0],
              used: chosen.name,
            });
          }
          break;
        }
      }

      if (!chosen) {
        missing.push({ glbName: entry.glbName, expected: entry.candidates[0] });
        continue;
      }

      onProgress?.(i + 1, allowlist.length, entry.glbName);
      try {
        const decoded = await getDecoded(chosen);
        const mb = buildMeshForType(
          entry.modelType,
          decoded.rimRgba,
          decoded.rimW,
          decoded.rimH,
          decoded.width,
          decoded.height,
          options.thickness,
          options.alphaThreshold
        );
        const useAlphaMask = entry.modelType === 'cross' ? true : decoded.hasTransparency;
        const glbBytes = packTexturedGlb(mb, decoded.pngBytes, useAlphaMask);
        items.push({
          id: `allow_${i}_${entry.glbName}`,
          glbName: entry.glbName,
          sourcePngName: chosen.name,
          expectedPngName: entry.candidates[0],
          usedFallback,
          modelType: entry.modelType,
          width: decoded.width,
          height: decoded.height,
          triangleCount: mb.idx.length / 3,
          useAlphaMask,
          glbBytes,
          previewDataUrl: decoded.previewDataUrl,
        });
      } catch (err) {
        items.push({
          id: `err_${i}_${entry.glbName}`,
          glbName: entry.glbName,
          sourcePngName: chosen.name,
          expectedPngName: entry.candidates[0],
          usedFallback,
          modelType: entry.modelType,
          width: 0,
          height: 0,
          triangleCount: 0,
          useAlphaMask: false,
          glbBytes: new Uint8Array(0),
          previewDataUrl: '',
          error: err instanceof Error ? err.message : 'Failed to build GLB',
        });
      }

      if (items.length % 6 === 0) {
        await new Promise((r) => window.setTimeout(r, 0));
      }
    }

    return {
      items,
      totalAllowlist: allowlist.length,
      exportedCount: items.filter((i) => !i.error).length,
      fallbacks,
      missing,
    };
  }

  // Any-PNG mode: convert every uploaded PNG using exact same textured GLB logic
  const items: TexturedGlbResultItem[] = [];
  const usedNames = new Set<string>();
  const modelType: BloxdModelType = options.customModelType || 'extrude';

  for (let i = 0; i < pngFiles.length; i++) {
    const file = pngFiles[i];
    onProgress?.(i + 1, pngFiles.length, file.name);
    const base = file.name.replace(/\.png$/i, '');
    let glbName = `${base}.glb`;
    let dup = 2;
    while (usedNames.has(glbName.toLowerCase())) {
      glbName = `${base}_${dup}.glb`;
      dup++;
    }
    usedNames.add(glbName.toLowerCase());

    try {
      const decoded = await getDecoded(file);
      const mb = buildMeshForType(
        modelType,
        decoded.rimRgba,
        decoded.rimW,
        decoded.rimH,
        decoded.width,
        decoded.height,
        options.thickness,
        options.alphaThreshold
      );
      const useAlphaMask = modelType === 'cross' ? true : decoded.hasTransparency;
      const glbBytes = packTexturedGlb(mb, decoded.pngBytes, useAlphaMask);
      items.push({
        id: `any_${i}_${glbName}`,
        glbName,
        sourcePngName: file.name,
        expectedPngName: file.name,
        usedFallback: false,
        modelType,
        width: decoded.width,
        height: decoded.height,
        triangleCount: mb.idx.length / 3,
        useAlphaMask,
        glbBytes,
        previewDataUrl: decoded.previewDataUrl,
      });
    } catch (err) {
      items.push({
        id: `err_${i}_${glbName}`,
        glbName,
        sourcePngName: file.name,
        expectedPngName: file.name,
        usedFallback: false,
        modelType,
        width: 0,
        height: 0,
        triangleCount: 0,
        useAlphaMask: false,
        glbBytes: new Uint8Array(0),
        previewDataUrl: '',
        error: err instanceof Error ? err.message : 'Failed to build GLB',
      });
    }

    if (i % 4 === 3) {
      await new Promise((r) => window.setTimeout(r, 0));
    }
  }

  return {
    items,
    totalAllowlist: pngFiles.length,
    exportedCount: items.filter((i) => !i.error).length,
    fallbacks: [],
    missing: [],
  };
}

export async function downloadTexturedModelsZip(
  items: TexturedGlbResultItem[],
  zipName = 'output_models.zip'
): Promise<number> {
  const valid = items.filter((i) => !i.error && i.glbBytes.byteLength > 0);
  if (valid.length === 0) throw new Error('No .glb models to package.');
  const zip = new JSZip();
  for (const item of valid) {
    zip.file(item.glbName, item.glbBytes);
  }
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  return blob.size;
}
