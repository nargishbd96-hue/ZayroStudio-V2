import * as THREE from 'three';
import JSZip from 'jszip';

export const WORLD_SIZE_X = 96;
export const WORLD_SIZE_Y = 56;
export const WORLD_SIZE_Z = 96;
export const CHUNK_SIZE = 24;
export const WATER_LEVEL = 16;

export type BiomeId =
  | 'maple-meadows'
  | 'cherry-grove'
  | 'alpine-taiga'
  | 'palm-desert'
  | 'moonstone-highlands';

export const BIOME_LABELS: Record<BiomeId, string> = {
  'maple-meadows': 'Maple Meadows (Bloxd)',
  'cherry-grove': 'Cherry Blossom Grove',
  'alpine-taiga': 'Alpine Pine & Peaks',
  'palm-desert': 'Palm Oasis Desert',
  'moonstone-highlands': 'Moonstone Highlands',
};

export const BlockId = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  BEDROCK: 4,
  SAND: 5,
  SANDSTONE: 6,
  CHISELED_SANDSTONE: 7,
  LOG_MAPLE: 8,
  PLANKS_MAPLE: 9,
  LEAVES_MAPLE: 10,
  LOG_CHERRY: 11,
  PLANKS_CHERRY: 12,
  LEAVES_CHERRY: 13,
  LOG_PINE: 14,
  PLANKS_PINE: 15,
  LEAVES_PINE: 16,
  LOG_PALM: 17,
  LEAVES_PALM: 18,
  SNOW_STONE: 19,
  SNOW: 20,
  ICE: 21,
  WATER: 22,
  LAVA: 23,
  GLASS: 24,
  COBBLESTONE_MOSSY: 25,
  STONEBRICK: 26,
  STONEBRICK_MOSSY: 27,
  OBSIDIAN: 28,
  CACTUS: 29,
  COAL_ORE: 30,
  IRON_ORE: 31,
  GOLD_ORE: 32,
  DIAMOND_ORE: 33,
  DIAMOND_BLOCK: 34,
  MOONSTONE_ORE: 35,
  MOONSTONE_BLOCK: 36,
  MOONSTONE_EXPLOSIVE: 37,
  CRAFTING_TABLE: 38,
  FURNACE: 39,
  CHEST: 40,
  TORCH: 41,
  RED_WOOL: 42,
  BLUE_WOOL: 43,
  GREEN_WOOL: 44,
  SPECTRAL_LEAVES: 45,
  END_STONE: 46,
  ALLIUM: 47,
  POPPY: 48,
  GOLD_CHECKPOINT: 49,
  EMERALD_FINISH: 50,
} as const;

export type BlockNumericId = (typeof BlockId)[keyof typeof BlockId];

export type ItemOrBlockId =
  | BlockNumericId
  | 'wood_pickaxe'
  | 'stone_pickaxe'
  | 'iron_pickaxe'
  | 'diamond_pickaxe'
  | 'moonstone_pickaxe'
  | 'wood_sword'
  | 'stone_sword'
  | 'iron_sword'
  | 'diamond_sword'
  | 'stick'
  | 'coal'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'diamond'
  | 'moonstone'
  | 'apple'
  | 'watermelon_slice'
  | 'bread';

export interface BlockDefinition {
  id: BlockNumericId;
  name: string;
  topTex: string;
  sideTex: string;
  bottomTex: string;
  solid: boolean;
  transparent: boolean;
  liquid?: boolean;
  crossMesh?: boolean;
  emissive?: boolean;
  hardness: number; // seconds with bare hands
  tool: 'pickaxe' | 'axe' | 'shovel' | 'any';
  drop: ItemOrBlockId;
  fallbackColor: string;
}

export const BLOCK_DEFS: Record<number, BlockDefinition> = {
  [BlockId.AIR]: {
    id: BlockId.AIR,
    name: 'Air',
    topTex: '',
    sideTex: '',
    bottomTex: '',
    solid: false,
    transparent: true,
    hardness: 0,
    tool: 'any',
    drop: BlockId.AIR,
    fallbackColor: '#000000',
  },
  [BlockId.GRASS]: {
    id: BlockId.GRASS,
    name: 'Grass Block',
    topTex: 'grass_top.png',
    sideTex: 'grass_side.png',
    bottomTex: 'dirt.png',
    solid: true,
    transparent: false,
    hardness: 0.65,
    tool: 'shovel',
    drop: BlockId.DIRT,
    fallbackColor: '#4ade80',
  },
  [BlockId.DIRT]: {
    id: BlockId.DIRT,
    name: 'Dirt',
    topTex: 'dirt.png',
    sideTex: 'dirt.png',
    bottomTex: 'dirt.png',
    solid: true,
    transparent: false,
    hardness: 0.55,
    tool: 'shovel',
    drop: BlockId.DIRT,
    fallbackColor: '#784b2a',
  },
  [BlockId.STONE]: {
    id: BlockId.STONE,
    name: 'Stone',
    topTex: 'stone.png',
    sideTex: 'stone.png',
    bottomTex: 'stone.png',
    solid: true,
    transparent: false,
    hardness: 1.6,
    tool: 'pickaxe',
    drop: BlockId.STONE,
    fallbackColor: '#64748b',
  },
  [BlockId.BEDROCK]: {
    id: BlockId.BEDROCK,
    name: 'Bedrock',
    topTex: 'bedrock.png',
    sideTex: 'bedrock.png',
    bottomTex: 'bedrock.png',
    solid: true,
    transparent: false,
    hardness: 999,
    tool: 'pickaxe',
    drop: BlockId.BEDROCK,
    fallbackColor: '#1e293b',
  },
  [BlockId.SAND]: {
    id: BlockId.SAND,
    name: 'Sand',
    topTex: 'sand.png',
    sideTex: 'sand.png',
    bottomTex: 'sand.png',
    solid: true,
    transparent: false,
    hardness: 0.5,
    tool: 'shovel',
    drop: BlockId.SAND,
    fallbackColor: '#e9d295',
  },
  [BlockId.SANDSTONE]: {
    id: BlockId.SANDSTONE,
    name: 'Sandstone',
    topTex: 'sandstone_top.png',
    sideTex: 'sandstone_normal.png',
    bottomTex: 'sandstone_top.png',
    solid: true,
    transparent: false,
    hardness: 1.3,
    tool: 'pickaxe',
    drop: BlockId.SANDSTONE,
    fallbackColor: '#d9bc7a',
  },
  [BlockId.CHISELED_SANDSTONE]: {
    id: BlockId.CHISELED_SANDSTONE,
    name: 'Chiseled Sandstone',
    topTex: 'sandstone_top.png',
    sideTex: 'chiseled_sandstone.png',
    bottomTex: 'sandstone_top.png',
    solid: true,
    transparent: false,
    hardness: 1.3,
    tool: 'pickaxe',
    drop: BlockId.CHISELED_SANDSTONE,
    fallbackColor: '#cbb06e',
  },
  [BlockId.LOG_MAPLE]: {
    id: BlockId.LOG_MAPLE,
    name: 'Maple Log',
    topTex: 'planks_maple.png',
    sideTex: 'log_maple.png',
    bottomTex: 'planks_maple.png',
    solid: true,
    transparent: false,
    hardness: 1.1,
    tool: 'axe',
    drop: BlockId.LOG_MAPLE,
    fallbackColor: '#7c4c29',
  },
  [BlockId.PLANKS_MAPLE]: {
    id: BlockId.PLANKS_MAPLE,
    name: 'Maple Planks',
    topTex: 'planks_maple.png',
    sideTex: 'planks_maple.png',
    bottomTex: 'planks_maple.png',
    solid: true,
    transparent: false,
    hardness: 0.9,
    tool: 'axe',
    drop: BlockId.PLANKS_MAPLE,
    fallbackColor: '#b57b45',
  },
  [BlockId.LEAVES_MAPLE]: {
    id: BlockId.LEAVES_MAPLE,
    name: 'Maple Leaves',
    topTex: 'leaves_maple.png',
    sideTex: 'leaves_maple.png',
    bottomTex: 'leaves_maple.png',
    solid: true,
    transparent: true,
    hardness: 0.25,
    tool: 'any',
    drop: BlockId.LEAVES_MAPLE,
    fallbackColor: '#22c55e',
  },
  [BlockId.LOG_CHERRY]: {
    id: BlockId.LOG_CHERRY,
    name: 'Cherry Log',
    topTex: 'planks_cherry.png',
    sideTex: 'log_cherry.png',
    bottomTex: 'planks_cherry.png',
    solid: true,
    transparent: false,
    hardness: 1.1,
    tool: 'axe',
    drop: BlockId.LOG_CHERRY,
    fallbackColor: '#6d3544',
  },
  [BlockId.PLANKS_CHERRY]: {
    id: BlockId.PLANKS_CHERRY,
    name: 'Cherry Planks',
    topTex: 'planks_cherry.png',
    sideTex: 'planks_cherry.png',
    bottomTex: 'planks_cherry.png',
    solid: true,
    transparent: false,
    hardness: 0.9,
    tool: 'axe',
    drop: BlockId.PLANKS_CHERRY,
    fallbackColor: '#fb7185',
  },
  [BlockId.LEAVES_CHERRY]: {
    id: BlockId.LEAVES_CHERRY,
    name: 'Cherry Blossoms',
    topTex: 'leaves_cherry.png',
    sideTex: 'leaves_cherry.png',
    bottomTex: 'leaves_cherry.png',
    solid: true,
    transparent: true,
    hardness: 0.25,
    tool: 'any',
    drop: BlockId.LEAVES_CHERRY,
    fallbackColor: '#f472b6',
  },
  [BlockId.LOG_PINE]: {
    id: BlockId.LOG_PINE,
    name: 'Pine Log',
    topTex: 'planks_pine.png',
    sideTex: 'log_pine.png',
    bottomTex: 'planks_pine.png',
    solid: true,
    transparent: false,
    hardness: 1.1,
    tool: 'axe',
    drop: BlockId.LOG_PINE,
    fallbackColor: '#5c3c24',
  },
  [BlockId.PLANKS_PINE]: {
    id: BlockId.PLANKS_PINE,
    name: 'Pine Planks',
    topTex: 'planks_pine.png',
    sideTex: 'planks_pine.png',
    bottomTex: 'planks_pine.png',
    solid: true,
    transparent: false,
    hardness: 0.9,
    tool: 'axe',
    drop: BlockId.PLANKS_PINE,
    fallbackColor: '#8f6340',
  },
  [BlockId.LEAVES_PINE]: {
    id: BlockId.LEAVES_PINE,
    name: 'Pine Needles',
    topTex: 'leaves_pine.png',
    sideTex: 'leaves_pine.png',
    bottomTex: 'leaves_pine.png',
    solid: true,
    transparent: true,
    hardness: 0.25,
    tool: 'any',
    drop: BlockId.LEAVES_PINE,
    fallbackColor: '#15803d',
  },
  [BlockId.LOG_PALM]: {
    id: BlockId.LOG_PALM,
    name: 'Palm Log',
    topTex: 'planks_palm.png',
    sideTex: 'log_palm.png',
    bottomTex: 'planks_palm.png',
    solid: true,
    transparent: false,
    hardness: 1.0,
    tool: 'axe',
    drop: BlockId.LOG_PALM,
    fallbackColor: '#a87e4b',
  },
  [BlockId.LEAVES_PALM]: {
    id: BlockId.LEAVES_PALM,
    name: 'Palm Fronds',
    topTex: 'leaves_palm.png',
    sideTex: 'leaves_palm.png',
    bottomTex: 'leaves_palm.png',
    solid: true,
    transparent: true,
    hardness: 0.25,
    tool: 'any',
    drop: BlockId.LEAVES_PALM,
    fallbackColor: '#65a30d',
  },
  [BlockId.SNOW_STONE]: {
    id: BlockId.SNOW_STONE,
    name: 'Snowy Stone',
    topTex: 'snow.png',
    sideTex: 'snowy_messy_stone_side.png',
    bottomTex: 'messy_stone.png',
    solid: true,
    transparent: false,
    hardness: 1.4,
    tool: 'pickaxe',
    drop: BlockId.SNOW_STONE,
    fallbackColor: '#cbd5e1',
  },
  [BlockId.SNOW]: {
    id: BlockId.SNOW,
    name: 'Snow Block',
    topTex: 'snow.png',
    sideTex: 'snow.png',
    bottomTex: 'snow.png',
    solid: true,
    transparent: false,
    hardness: 0.4,
    tool: 'shovel',
    drop: BlockId.SNOW,
    fallbackColor: '#f8fafc',
  },
  [BlockId.ICE]: {
    id: BlockId.ICE,
    name: 'Ice',
    topTex: 'ice.png',
    sideTex: 'ice.png',
    bottomTex: 'ice.png',
    solid: true,
    transparent: true,
    hardness: 0.5,
    tool: 'pickaxe',
    drop: BlockId.ICE,
    fallbackColor: '#7dd3fc',
  },
  [BlockId.WATER]: {
    id: BlockId.WATER,
    name: 'Water',
    topTex: 'water.png',
    sideTex: 'water.png',
    bottomTex: 'water.png',
    solid: false,
    transparent: true,
    liquid: true,
    hardness: 99,
    tool: 'any',
    drop: BlockId.AIR,
    fallbackColor: '#0284c7',
  },
  [BlockId.LAVA]: {
    id: BlockId.LAVA,
    name: 'Lava',
    topTex: 'lava0.png',
    sideTex: 'lava1.png',
    bottomTex: 'lava0.png',
    solid: false,
    transparent: false,
    liquid: true,
    emissive: true,
    hardness: 99,
    tool: 'any',
    drop: BlockId.AIR,
    fallbackColor: '#f97316',
  },
  [BlockId.GLASS]: {
    id: BlockId.GLASS,
    name: 'Glass',
    topTex: 'glass.png',
    sideTex: 'glass.png',
    bottomTex: 'glass.png',
    solid: true,
    transparent: true,
    hardness: 0.35,
    tool: 'any',
    drop: BlockId.GLASS,
    fallbackColor: '#bae6fd',
  },
  [BlockId.COBBLESTONE_MOSSY]: {
    id: BlockId.COBBLESTONE_MOSSY,
    name: 'Mossy Cobblestone',
    topTex: 'mossy_cobblestone.png',
    sideTex: 'mossy_cobblestone.png',
    bottomTex: 'mossy_cobblestone.png',
    solid: true,
    transparent: false,
    hardness: 1.6,
    tool: 'pickaxe',
    drop: BlockId.COBBLESTONE_MOSSY,
    fallbackColor: '#4d7c59',
  },
  [BlockId.STONEBRICK]: {
    id: BlockId.STONEBRICK,
    name: 'Stone Bricks',
    topTex: 'stonebrick.png',
    sideTex: 'stonebrick.png',
    bottomTex: 'stonebrick.png',
    solid: true,
    transparent: false,
    hardness: 1.7,
    tool: 'pickaxe',
    drop: BlockId.STONEBRICK,
    fallbackColor: '#64748b',
  },
  [BlockId.STONEBRICK_MOSSY]: {
    id: BlockId.STONEBRICK_MOSSY,
    name: 'Mossy Stone Bricks',
    topTex: 'stonebrick_mossy.png',
    sideTex: 'stonebrick_mossy.png',
    bottomTex: 'stonebrick_mossy.png',
    solid: true,
    transparent: false,
    hardness: 1.7,
    tool: 'pickaxe',
    drop: BlockId.STONEBRICK_MOSSY,
    fallbackColor: '#52796f',
  },
  [BlockId.OBSIDIAN]: {
    id: BlockId.OBSIDIAN,
    name: 'Obsidian',
    topTex: 'obsidian.png',
    sideTex: 'obsidian.png',
    bottomTex: 'obsidian.png',
    solid: true,
    transparent: false,
    hardness: 5.5,
    tool: 'pickaxe',
    drop: BlockId.OBSIDIAN,
    fallbackColor: '#1e1b4b',
  },
  [BlockId.CACTUS]: {
    id: BlockId.CACTUS,
    name: 'Cactus',
    topTex: 'cactus_top.png',
    sideTex: 'cactus_side.png',
    bottomTex: 'cactus_top.png',
    solid: true,
    transparent: false,
    hardness: 0.45,
    tool: 'any',
    drop: BlockId.CACTUS,
    fallbackColor: '#15803d',
  },
  [BlockId.COAL_ORE]: {
    id: BlockId.COAL_ORE,
    name: 'Coal Ore',
    topTex: 'coal_ore.png',
    sideTex: 'coal_ore.png',
    bottomTex: 'coal_ore.png',
    solid: true,
    transparent: false,
    hardness: 1.8,
    tool: 'pickaxe',
    drop: 'coal',
    fallbackColor: '#334155',
  },
  [BlockId.IRON_ORE]: {
    id: BlockId.IRON_ORE,
    name: 'Iron Ore',
    topTex: 'iron_ore.png',
    sideTex: 'iron_ore.png',
    bottomTex: 'iron_ore.png',
    solid: true,
    transparent: false,
    hardness: 2.1,
    tool: 'pickaxe',
    drop: 'iron_ingot',
    fallbackColor: '#94a3b8',
  },
  [BlockId.GOLD_ORE]: {
    id: BlockId.GOLD_ORE,
    name: 'Gold Ore',
    topTex: 'gold_ore.png',
    sideTex: 'gold_ore.png',
    bottomTex: 'gold_ore.png',
    solid: true,
    transparent: false,
    hardness: 2.3,
    tool: 'pickaxe',
    drop: 'gold_ingot',
    fallbackColor: '#facc15',
  },
  [BlockId.DIAMOND_ORE]: {
    id: BlockId.DIAMOND_ORE,
    name: 'Diamond Ore',
    topTex: 'diamond_ore.png',
    sideTex: 'diamond_ore.png',
    bottomTex: 'diamond_ore.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 2.8,
    tool: 'pickaxe',
    drop: 'diamond',
    fallbackColor: '#38bdf8',
  },
  [BlockId.DIAMOND_BLOCK]: {
    id: BlockId.DIAMOND_BLOCK,
    name: 'Diamond Block',
    topTex: 'diamond_block.png',
    sideTex: 'diamond_block.png',
    bottomTex: 'diamond_block.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 3.0,
    tool: 'pickaxe',
    drop: BlockId.DIAMOND_BLOCK,
    fallbackColor: '#38bdf8',
  },
  [BlockId.MOONSTONE_ORE]: {
    id: BlockId.MOONSTONE_ORE,
    name: 'Moonstone Ore',
    topTex: 'moonstone_ore.png',
    sideTex: 'moonstone_ore.png',
    bottomTex: 'moonstone_ore.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 2.8,
    tool: 'pickaxe',
    drop: 'moonstone',
    fallbackColor: '#c084fc',
  },
  [BlockId.MOONSTONE_BLOCK]: {
    id: BlockId.MOONSTONE_BLOCK,
    name: 'Moonstone Block',
    topTex: 'moonstone_block.png',
    sideTex: 'moonstone_block.png',
    bottomTex: 'moonstone_block.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 3.0,
    tool: 'pickaxe',
    drop: BlockId.MOONSTONE_BLOCK,
    fallbackColor: '#a855f7',
  },
  [BlockId.MOONSTONE_EXPLOSIVE]: {
    id: BlockId.MOONSTONE_EXPLOSIVE,
    name: 'Moonstone Explosive',
    topTex: 'moonstone_explosive_top.png',
    sideTex: 'moonstone_explosive_side.png',
    bottomTex: 'moonstone_explosive_top.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 0.4,
    tool: 'any',
    drop: BlockId.MOONSTONE_EXPLOSIVE,
    fallbackColor: '#ef4444',
  },
  [BlockId.CRAFTING_TABLE]: {
    id: BlockId.CRAFTING_TABLE,
    name: 'Crafting Table',
    topTex: 'crafting_table_top.png',
    sideTex: 'crafting_table_side.png',
    bottomTex: 'planks_maple.png',
    solid: true,
    transparent: false,
    hardness: 1.0,
    tool: 'axe',
    drop: BlockId.CRAFTING_TABLE,
    fallbackColor: '#b45309',
  },
  [BlockId.FURNACE]: {
    id: BlockId.FURNACE,
    name: 'Furnace',
    topTex: 'furnace_top.png',
    sideTex: 'furnace_front.png',
    bottomTex: 'furnace_top.png',
    solid: true,
    transparent: false,
    hardness: 1.8,
    tool: 'pickaxe',
    drop: BlockId.FURNACE,
    fallbackColor: '#475569',
  },
  [BlockId.CHEST]: {
    id: BlockId.CHEST,
    name: 'Chest',
    topTex: 'chest_top.png',
    sideTex: 'chest_front.png',
    bottomTex: 'chest_top.png',
    solid: true,
    transparent: false,
    hardness: 1.1,
    tool: 'axe',
    drop: BlockId.CHEST,
    fallbackColor: '#a16207',
  },
  [BlockId.TORCH]: {
    id: BlockId.TORCH,
    name: 'Torch',
    topTex: 'torch.png',
    sideTex: 'torch.png',
    bottomTex: 'torch.png',
    solid: false,
    transparent: true,
    crossMesh: true,
    emissive: true,
    hardness: 0.12,
    tool: 'any',
    drop: BlockId.TORCH,
    fallbackColor: '#fbbf24',
  },
  [BlockId.RED_WOOL]: {
    id: BlockId.RED_WOOL,
    name: 'Red Wool',
    topTex: 'wool_colored_red.png',
    sideTex: 'wool_colored_red.png',
    bottomTex: 'wool_colored_red.png',
    solid: true,
    transparent: false,
    hardness: 0.45,
    tool: 'any',
    drop: BlockId.RED_WOOL,
    fallbackColor: '#ef4444',
  },
  [BlockId.BLUE_WOOL]: {
    id: BlockId.BLUE_WOOL,
    name: 'Blue Wool',
    topTex: 'wool_colored_blue.png',
    sideTex: 'wool_colored_blue.png',
    bottomTex: 'wool_colored_blue.png',
    solid: true,
    transparent: false,
    hardness: 0.45,
    tool: 'any',
    drop: BlockId.BLUE_WOOL,
    fallbackColor: '#3b82f6',
  },
  [BlockId.GREEN_WOOL]: {
    id: BlockId.GREEN_WOOL,
    name: 'Green Wool',
    topTex: 'wool_colored_green.png',
    sideTex: 'wool_colored_green.png',
    bottomTex: 'wool_colored_green.png',
    solid: true,
    transparent: false,
    hardness: 0.45,
    tool: 'any',
    drop: BlockId.GREEN_WOOL,
    fallbackColor: '#22c55e',
  },
  [BlockId.SPECTRAL_LEAVES]: {
    id: BlockId.SPECTRAL_LEAVES,
    name: 'Spectral Leaves',
    topTex: 'leaves_spectral.png',
    sideTex: 'leaves_spectral.png',
    bottomTex: 'leaves_spectral.png',
    solid: true,
    transparent: true,
    emissive: true,
    hardness: 0.25,
    tool: 'any',
    drop: BlockId.SPECTRAL_LEAVES,
    fallbackColor: '#38bdf8',
  },
  [BlockId.END_STONE]: {
    id: BlockId.END_STONE,
    name: 'Moonstone Crust',
    topTex: 'end_stone.png',
    sideTex: 'end_stone.png',
    bottomTex: 'end_stone.png',
    solid: true,
    transparent: false,
    hardness: 1.8,
    tool: 'pickaxe',
    drop: BlockId.END_STONE,
    fallbackColor: '#d9d9a8',
  },
  [BlockId.ALLIUM]: {
    id: BlockId.ALLIUM,
    name: 'Allium',
    topTex: 'allium.png',
    sideTex: 'allium.png',
    bottomTex: 'allium.png',
    solid: false,
    transparent: true,
    crossMesh: true,
    hardness: 0.08,
    tool: 'any',
    drop: BlockId.ALLIUM,
    fallbackColor: '#d946ef',
  },
  [BlockId.POPPY]: {
    id: BlockId.POPPY,
    name: 'Poppy',
    topTex: 'poppy.png',
    sideTex: 'poppy.png',
    bottomTex: 'poppy.png',
    solid: false,
    transparent: true,
    crossMesh: true,
    hardness: 0.08,
    tool: 'any',
    drop: BlockId.POPPY,
    fallbackColor: '#ef4444',
  },
  [BlockId.GOLD_CHECKPOINT]: {
    id: BlockId.GOLD_CHECKPOINT,
    name: 'Gold Checkpoint',
    topTex: 'gold_block.png',
    sideTex: 'gold_block.png',
    bottomTex: 'gold_block.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 2.2,
    tool: 'pickaxe',
    drop: BlockId.GOLD_CHECKPOINT,
    fallbackColor: '#facc15',
  },
  [BlockId.EMERALD_FINISH]: {
    id: BlockId.EMERALD_FINISH,
    name: 'Emerald Finish',
    topTex: 'emerald_block.png',
    sideTex: 'emerald_block.png',
    bottomTex: 'emerald_block.png',
    solid: true,
    transparent: false,
    emissive: true,
    hardness: 2.4,
    tool: 'pickaxe',
    drop: BlockId.EMERALD_FINISH,
    fallbackColor: '#10b981',
  },
};

export interface ItemMeta {
  id: ItemOrBlockId;
  name: string;
  iconTex: string;
  isBlock: boolean;
  isTool?: 'pickaxe' | 'sword';
  miningMultiplier?: number;
  attackDamage?: number;
  foodHeal?: number;
}

export const NON_BLOCK_ITEMS: Record<string, ItemMeta> = {
  wood_pickaxe: {
    id: 'wood_pickaxe',
    name: 'Wood Pickaxe',
    iconTex: 'wooden_pickaxe.png',
    isBlock: false,
    isTool: 'pickaxe',
    miningMultiplier: 2.2,
  },
  stone_pickaxe: {
    id: 'stone_pickaxe',
    name: 'Stone Pickaxe',
    iconTex: 'stone_pickaxe.png',
    isBlock: false,
    isTool: 'pickaxe',
    miningMultiplier: 3.4,
  },
  iron_pickaxe: {
    id: 'iron_pickaxe',
    name: 'Iron Pickaxe',
    iconTex: 'iron_pickaxe.png',
    isBlock: false,
    isTool: 'pickaxe',
    miningMultiplier: 4.8,
  },
  diamond_pickaxe: {
    id: 'diamond_pickaxe',
    name: 'Diamond Pickaxe',
    iconTex: 'diamond_pickaxe.png',
    isBlock: false,
    isTool: 'pickaxe',
    miningMultiplier: 6.5,
  },
  moonstone_pickaxe: {
    id: 'moonstone_pickaxe',
    name: 'Moonstone Pickaxe',
    iconTex: 'moonstone_pickaxe.png',
    isBlock: false,
    isTool: 'pickaxe',
    miningMultiplier: 9.0,
  },
  wood_sword: {
    id: 'wood_sword',
    name: 'Wood Sword',
    iconTex: 'wooden_sword.png',
    isBlock: false,
    isTool: 'sword',
    attackDamage: 4,
  },
  stone_sword: {
    id: 'stone_sword',
    name: 'Stone Sword',
    iconTex: 'stone_sword.png',
    isBlock: false,
    isTool: 'sword',
    attackDamage: 5,
  },
  iron_sword: {
    id: 'iron_sword',
    name: 'Iron Sword',
    iconTex: 'iron_sword.png',
    isBlock: false,
    isTool: 'sword',
    attackDamage: 7,
  },
  diamond_sword: {
    id: 'diamond_sword',
    name: 'Diamond Sword',
    iconTex: 'diamond_sword.png',
    isBlock: false,
    isTool: 'sword',
    attackDamage: 9,
  },
  stick: { id: 'stick', name: 'Stick', iconTex: 'stick.png', isBlock: false },
  coal: { id: 'coal', name: 'Coal', iconTex: 'coal.png', isBlock: false },
  iron_ingot: { id: 'iron_ingot', name: 'Iron Bar', iconTex: 'iron_ingot.png', isBlock: false },
  gold_ingot: { id: 'gold_ingot', name: 'Gold Bar', iconTex: 'gold_ingot.png', isBlock: false },
  diamond: { id: 'diamond', name: 'Diamond', iconTex: 'diamond.png', isBlock: false },
  moonstone: { id: 'moonstone', name: 'Moonstone', iconTex: 'moonstone.png', isBlock: false },
  apple: { id: 'apple', name: 'Apple', iconTex: 'apple.png', isBlock: false, foodHeal: 4 },
  watermelon_slice: {
    id: 'watermelon_slice',
    name: 'Melon Slice',
    iconTex: 'watermelon_slice.png',
    isBlock: false,
    foodHeal: 3,
  },
  bread: { id: 'bread', name: 'Bread', iconTex: 'bread.png', isBlock: false, foodHeal: 6 },
};

export function getItemDisplayMeta(id: ItemOrBlockId): ItemMeta {
  if (typeof id === 'number') {
    const def = BLOCK_DEFS[id] ?? BLOCK_DEFS[BlockId.DIRT];
    return {
      id,
      name: def.name,
      iconTex: def.sideTex || def.topTex || 'dirt.png',
      isBlock: true,
    };
  }
  return NON_BLOCK_ITEMS[id] ?? NON_BLOCK_ITEMS.stick;
}

export function getTextureUrl(texFile: string): string {
  return `/assets/bloxd/default/${texFile}`;
}

export interface CraftingRecipe {
  id: string;
  output: ItemOrBlockId;
  count: number;
  ingredients: Array<{ item: ItemOrBlockId; count: number }>;
  category: 'Basics' | 'Tools' | 'Combat' | 'Blocks';
}

export const SURVIVAL_RECIPES: CraftingRecipe[] = [
  {
    id: 'planks-maple',
    output: BlockId.PLANKS_MAPLE,
    count: 4,
    ingredients: [{ item: BlockId.LOG_MAPLE, count: 1 }],
    category: 'Basics',
  },
  {
    id: 'planks-cherry',
    output: BlockId.PLANKS_CHERRY,
    count: 4,
    ingredients: [{ item: BlockId.LOG_CHERRY, count: 1 }],
    category: 'Basics',
  },
  {
    id: 'planks-pine',
    output: BlockId.PLANKS_PINE,
    count: 4,
    ingredients: [{ item: BlockId.LOG_PINE, count: 1 }],
    category: 'Basics',
  },
  {
    id: 'sticks',
    output: 'stick',
    count: 4,
    ingredients: [{ item: BlockId.PLANKS_MAPLE, count: 2 }],
    category: 'Basics',
  },
  {
    id: 'crafting-table',
    output: BlockId.CRAFTING_TABLE,
    count: 1,
    ingredients: [{ item: BlockId.PLANKS_MAPLE, count: 4 }],
    category: 'Basics',
  },
  {
    id: 'chest',
    output: BlockId.CHEST,
    count: 1,
    ingredients: [{ item: BlockId.PLANKS_MAPLE, count: 6 }],
    category: 'Blocks',
  },
  {
    id: 'furnace',
    output: BlockId.FURNACE,
    count: 1,
    ingredients: [{ item: BlockId.STONE, count: 6 }],
    category: 'Blocks',
  },
  {
    id: 'torches',
    output: BlockId.TORCH,
    count: 4,
    ingredients: [
      { item: 'coal', count: 1 },
      { item: 'stick', count: 1 },
    ],
    category: 'Basics',
  },
  {
    id: 'wood-pickaxe',
    output: 'wood_pickaxe',
    count: 1,
    ingredients: [
      { item: BlockId.PLANKS_MAPLE, count: 3 },
      { item: 'stick', count: 2 },
    ],
    category: 'Tools',
  },
  {
    id: 'stone-pickaxe',
    output: 'stone_pickaxe',
    count: 1,
    ingredients: [
      { item: BlockId.STONE, count: 3 },
      { item: 'stick', count: 2 },
    ],
    category: 'Tools',
  },
  {
    id: 'iron-pickaxe',
    output: 'iron_pickaxe',
    count: 1,
    ingredients: [
      { item: 'iron_ingot', count: 3 },
      { item: 'stick', count: 2 },
    ],
    category: 'Tools',
  },
  {
    id: 'diamond-pickaxe',
    output: 'diamond_pickaxe',
    count: 1,
    ingredients: [
      { item: 'diamond', count: 3 },
      { item: 'stick', count: 2 },
    ],
    category: 'Tools',
  },
  {
    id: 'moonstone-pickaxe',
    output: 'moonstone_pickaxe',
    count: 1,
    ingredients: [
      { item: 'moonstone', count: 3 },
      { item: 'stick', count: 2 },
    ],
    category: 'Tools',
  },
  {
    id: 'diamond-sword',
    output: 'diamond_sword',
    count: 1,
    ingredients: [
      { item: 'diamond', count: 2 },
      { item: 'stick', count: 1 },
    ],
    category: 'Combat',
  },
  {
    id: 'moonstone-explosive',
    output: BlockId.MOONSTONE_EXPLOSIVE,
    count: 2,
    ingredients: [
      { item: 'moonstone', count: 1 },
      { item: BlockId.SAND, count: 3 },
    ],
    category: 'Combat',
  },
  {
    id: 'diamond-block',
    output: BlockId.DIAMOND_BLOCK,
    count: 1,
    ingredients: [{ item: 'diamond', count: 4 }],
    category: 'Blocks',
  },
  {
    id: 'moonstone-block',
    output: BlockId.MOONSTONE_BLOCK,
    count: 1,
    ingredients: [{ item: 'moonstone', count: 4 }],
    category: 'Blocks',
  },
];

export function matchCraftingGrid(
  grid: Array<ItemOrBlockId | null>
): CraftingRecipe | null {
  const counts = new Map<ItemOrBlockId, number>();
  let totalItems = 0;
  for (const cell of grid) {
    if (cell !== null && cell !== BlockId.AIR) {
      counts.set(cell, (counts.get(cell) ?? 0) + 1);
      totalItems++;
    }
  }
  if (totalItems === 0) return null;

  for (const rec of SURVIVAL_RECIPES) {
    const reqTotal = rec.ingredients.reduce((acc, ing) => acc + ing.count, 0);
    if (reqTotal !== totalItems) continue;
    const exact = rec.ingredients.every(
      (ing) => (counts.get(ing.item) ?? 0) === ing.count
    );
    if (exact) return rec;
  }
  return null;
}

// Deterministic integer hash + 2D/3D smooth value noise
function hash2(x: number, z: number, seed: number): number {
  let h = (x * 374761393 + z * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function hash3(x: number, y: number, z: number, seed: number): number {
  let h = (x * 374761393 + y * 982451653 + z * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothNoise2D(x: number, z: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sz = z / scale;
  const x0 = Math.floor(sx);
  const z0 = Math.floor(sz);
  const fx = sx - x0;
  const fz = sz - z0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const n00 = hash2(x0, z0, seed);
  const n10 = hash2(x0 + 1, z0, seed);
  const n01 = hash2(x0, z0 + 1, seed);
  const n11 = hash2(x0 + 1, z0 + 1, seed);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}

function fbm2D(x: number, z: number, seed: number): number {
  return (
    smoothNoise2D(x, z, 32, seed) * 0.55 +
    smoothNoise2D(x, z, 15, seed + 17) * 0.3 +
    smoothNoise2D(x, z, 7, seed + 53) * 0.15
  );
}

export class VoxelWorld {
  public readonly blocks: Uint8Array;
  public readonly seed: number;
  public readonly biomeMap: BiomeId[];

  constructor(seed = 2026) {
    this.seed = seed;
    this.blocks = new Uint8Array(WORLD_SIZE_X * WORLD_SIZE_Y * WORLD_SIZE_Z);
    this.biomeMap = new Array(WORLD_SIZE_X * WORLD_SIZE_Z);
    this.generate();
  }

  public inBounds(x: number, y: number, z: number): boolean {
    return (
      x >= 0 &&
      x < WORLD_SIZE_X &&
      y >= 0 &&
      y < WORLD_SIZE_Y &&
      z >= 0 &&
      z < WORLD_SIZE_Z
    );
  }

  public get(x: number, y: number, z: number): BlockNumericId {
    if (!this.inBounds(x, y, z)) return BlockId.AIR;
    return this.blocks[(y * WORLD_SIZE_Z + z) * WORLD_SIZE_X + x] as BlockNumericId;
  }

  public set(x: number, y: number, z: number, id: BlockNumericId) {
    if (!this.inBounds(x, y, z)) return;
    this.blocks[(y * WORLD_SIZE_Z + z) * WORLD_SIZE_X + x] = id;
  }

  public getBiomeAt(x: number, z: number): BiomeId {
    const cx = Math.max(0, Math.min(WORLD_SIZE_X - 1, Math.floor(x)));
    const cz = Math.max(0, Math.min(WORLD_SIZE_Z - 1, Math.floor(z)));
    return this.biomeMap[cz * WORLD_SIZE_X + cx] ?? 'maple-meadows';
  }

  public getSurfaceY(x: number, z: number): number {
    for (let y = WORLD_SIZE_Y - 2; y >= 1; y--) {
      const b = this.get(x, y, z);
      if (b !== BlockId.AIR && b !== BlockId.WATER && !BLOCK_DEFS[b]?.crossMesh) {
        return y;
      }
    }
    return WATER_LEVEL + 2;
  }

  private generate() {
    for (let z = 0; z < WORLD_SIZE_Z; z++) {
      for (let x = 0; x < WORLD_SIZE_X; x++) {
        // Keep central spawn plaza gently playable Maple Meadows / Cherry edge
        const distFromSpawn = Math.hypot(x - 48, z - 48);
        const temp = smoothNoise2D(x, z, 36, this.seed + 101);
        const magic = smoothNoise2D(x, z, 34, this.seed + 313);

        let biome: BiomeId = 'maple-meadows';
        if (distFromSpawn > 14) {
          if (magic > 0.7) biome = 'moonstone-highlands';
          else if (temp > 0.66) biome = 'palm-desert';
          else if (temp < 0.32) biome = 'alpine-taiga';
          else if (magic > 0.48 && temp >= 0.42) biome = 'cherry-grove';
        }
        this.biomeMap[z * WORLD_SIZE_X + x] = biome;

        const baseN = fbm2D(x, z, this.seed);
        let h = Math.round(14 + baseN * 14);
        if (biome === 'alpine-taiga') h += Math.round(baseN * 9);
        if (biome === 'moonstone-highlands') h += Math.round(baseN * 7);
        if (biome === 'palm-desert') h = Math.round(15 + baseN * 7);
        if (distFromSpawn < 10) {
          h = Math.round(lerp(20, h, distFromSpawn / 10));
        }
        h = Math.max(6, Math.min(WORLD_SIZE_Y - 14, h));

        for (let y = 0; y <= h; y++) {
          if (y === 0) {
            this.set(x, y, z, BlockId.BEDROCK);
            continue;
          }

          // Underground lava pocket near y=1..2
          if (y <= 2 && hash3(x, y, z, this.seed + 9) > 0.88) {
            this.set(x, y, z, BlockId.LAVA);
            continue;
          }

          // Caves below surface - 3
          if (y < h - 3 && y > 3) {
            const cave =
              smoothNoise2D(x + y * 0.6, z - y * 0.4, 9, this.seed + 77) * 0.6 +
              hash3(x >> 1, y >> 1, z >> 1, this.seed + 88) * 0.4;
            if (cave > 0.77) {
              this.set(x, y, z, BlockId.AIR);
              continue;
            }
          }

          if (y === h) {
            if (h <= WATER_LEVEL && biome !== 'palm-desert') {
              this.set(x, y, z, BlockId.SAND);
            } else if (biome === 'palm-desert') {
              this.set(x, y, z, BlockId.SAND);
            } else if (biome === 'alpine-taiga') {
              this.set(x, y, z, h > 25 ? BlockId.SNOW : BlockId.SNOW_STONE);
            } else if (biome === 'moonstone-highlands') {
              this.set(x, y, z, h > 25 ? BlockId.END_STONE : BlockId.GRASS);
            } else {
              this.set(x, y, z, BlockId.GRASS);
            }
          } else if (y >= h - 3) {
            if (biome === 'palm-desert') this.set(x, y, z, BlockId.SANDSTONE);
            else if (biome === 'alpine-taiga') this.set(x, y, z, BlockId.SNOW_STONE);
            else this.set(x, y, z, BlockId.DIRT);
          } else {
            // Stone & Ore veins
            const r = hash3(x, y, z, this.seed + 501);
            if (y < 14 && r > 0.968) {
              this.set(x, y, z, biome === 'moonstone-highlands' ? BlockId.MOONSTONE_ORE : BlockId.DIAMOND_ORE);
            } else if (y < 16 && r > 0.95) {
              this.set(x, y, z, BlockId.MOONSTONE_ORE);
            } else if (y < 20 && r > 0.935) {
              this.set(x, y, z, BlockId.GOLD_ORE);
            } else if (r > 0.905) {
              this.set(x, y, z, BlockId.IRON_ORE);
            } else if (r > 0.87) {
              this.set(x, y, z, BlockId.COAL_ORE);
            } else {
              this.set(x, y, z, BlockId.STONE);
            }
          }
        }

        // Fill Water / Ice up to WATER_LEVEL
        if (h < WATER_LEVEL) {
          for (let y = h + 1; y <= WATER_LEVEL; y++) {
            this.set(
              x,
              y,
              z,
              y === WATER_LEVEL && biome === 'alpine-taiga' ? BlockId.ICE : BlockId.WATER
            );
          }
        }
      }
    }

    // Flora & Trees (skip structure zones)
    for (let z = 4; z < WORLD_SIZE_Z - 4; z++) {
      for (let x = 4; x < WORLD_SIZE_X - 4; x++) {
        const sy = this.getSurfaceY(x, z);
        const top = this.get(x, sy, z);
        if (top === BlockId.WATER || top === BlockId.ICE || sy <= WATER_LEVEL) continue;
        if (Math.hypot(x - 48, z - 48) < 6) continue;

        const biome = this.getBiomeAt(x, z);
        const r = hash2(x, z, this.seed + 999);

        if (biome === 'palm-desert') {
          if (r > 0.992) {
            const ch = 2 + (Math.floor(r * 100) % 2);
            for (let dy = 1; dy <= ch; dy++) this.set(x, sy + dy, z, BlockId.CACTUS);
          } else if (r > 0.985 && sy <= WATER_LEVEL + 3) {
            this.placeTree(x, sy + 1, z, BlockId.LOG_PALM, BlockId.LEAVES_PALM, 5);
          }
        } else if (biome === 'maple-meadows') {
          if (r > 0.988) this.placeTree(x, sy + 1, z, BlockId.LOG_MAPLE, BlockId.LEAVES_MAPLE, 4);
          else if (r > 0.94 && r < 0.955) this.set(x, sy + 1, z, BlockId.POPPY);
          else if (r > 0.955 && r < 0.968) this.set(x, sy + 1, z, BlockId.ALLIUM);
        } else if (biome === 'cherry-grove') {
          if (r > 0.983) this.placeTree(x, sy + 1, z, BlockId.LOG_CHERRY, BlockId.LEAVES_CHERRY, 5);
          else if (r > 0.945 && r < 0.965) this.set(x, sy + 1, z, BlockId.ALLIUM);
        } else if (biome === 'alpine-taiga') {
          if (r > 0.984) this.placePineTree(x, sy + 1, z);
        } else if (biome === 'moonstone-highlands') {
          if (r > 0.989) {
            this.placeTree(x, sy + 1, z, BlockId.LOG_PINE, BlockId.SPECTRAL_LEAVES, 4);
          } else if (r > 0.975 && r <= 0.982) {
            // Glowing moonstone spire
            this.set(x, sy + 1, z, BlockId.MOONSTONE_ORE);
            this.set(x, sy + 2, z, BlockId.MOONSTONE_BLOCK);
          }
        }
      }
    }

    // Spawn Mixed Minecraft + Bloxd.io Structures!
    this.buildStarterBloxdOutpost(54, 44);
    this.buildMinecraftWatchtower(26, 26);
    this.buildSandstonePyramid(74, 24);
    this.buildMoonstoneShrinePortal(24, 72);
    this.buildBridgeOverPond(68, 70);
  }

  private placeTree(
    x: number,
    y: number,
    z: number,
    logId: BlockNumericId,
    leafId: BlockNumericId,
    trunkH: number
  ) {
    for (let dy = 0; dy < trunkH; dy++) {
      this.set(x, y + dy, z, logId);
    }
    const topY = y + trunkH;
    for (let ly = topY - 2; ly <= topY + 1; ly++) {
      const rad = ly >= topY ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && ly === topY + 1) continue;
          if (this.get(x + dx, ly, z + dz) === BlockId.AIR) {
            this.set(x + dx, ly, z + dz, leafId);
          }
        }
      }
    }
  }

  private placePineTree(x: number, y: number, z: number) {
    for (let dy = 0; dy < 6; dy++) this.set(x, y + dy, z, BlockId.LOG_PINE);
    for (let ly = y + 2; ly <= y + 6; ly++) {
      const rad = ly >= y + 5 ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) + Math.abs(dz) > rad + 1) continue;
          if (this.get(x + dx, ly, z + dz) === BlockId.AIR) {
            this.set(x + dx, ly, z + dz, BlockId.LEAVES_PINE);
          }
        }
      }
    }
  }

  private flattenFoundation(cx: number, cz: number, halfW: number, halfD: number, baseMat: BlockNumericId): number {
    const baseY = Math.max(WATER_LEVEL + 1, this.getSurfaceY(cx, cz));
    for (let z = cz - halfD; z <= cz + halfD; z++) {
      for (let x = cx - halfW; x <= cx + halfW; x++) {
        for (let y = baseY - 3; y <= baseY; y++) {
          if (this.get(x, y, z) === BlockId.AIR || this.get(x, y, z) === BlockId.WATER) {
            this.set(x, y, z, baseMat);
          }
        }
        this.set(x, baseY, z, baseMat);
        for (let y = baseY + 1; y <= baseY + 10; y++) {
          this.set(x, y, z, BlockId.AIR);
        }
      }
    }
    return baseY;
  }

  // 1. Bloxd.io Starter Wood Outpost (near Spawn!)
  private buildStarterBloxdOutpost(cx: number, cz: number) {
    const by = this.flattenFoundation(cx, cz, 3, 3, BlockId.PLANKS_MAPLE);
    for (let y = by + 1; y <= by + 3; y++) {
      for (let z = cz - 3; z <= cz + 3; z++) {
        for (let x = cx - 3; x <= cx + 3; x++) {
          const edgeX = x === cx - 3 || x === cx + 3;
          const edgeZ = z === cz - 3 || z === cz + 3;
          if (edgeX && edgeZ) {
            this.set(x, y, z, BlockId.LOG_MAPLE);
          } else if (edgeX || edgeZ) {
            // Doorway facing spawn (-X)
            if (x === cx - 3 && z === cz && y <= by + 2) continue;
            if (y === by + 2 && (x === cx || z === cz)) {
              this.set(x, y, z, BlockId.GLASS);
            } else {
              this.set(x, y, z, BlockId.PLANKS_MAPLE);
            }
          }
        }
      }
    }
    // Roof
    for (let z = cz - 3; z <= cz + 3; z++) {
      for (let x = cx - 3; x <= cx + 3; x++) {
        this.set(x, by + 4, z, BlockId.PLANKS_PINE);
      }
    }
    // Workstations & Torches inside
    this.set(cx + 2, by + 1, cz - 2, BlockId.CRAFTING_TABLE);
    this.set(cx + 2, by + 1, cz - 1, BlockId.FURNACE);
    this.set(cx + 2, by + 1, cz + 2, BlockId.CHEST);
    this.set(cx - 2, by + 2, cz - 2, BlockId.TORCH);
    this.set(cx - 4, by + 2, cz - 1, BlockId.TORCH);
  }

  // 2. Minecraft Mossy Stone Watchtower
  private buildMinecraftWatchtower(cx: number, cz: number) {
    const by = this.flattenFoundation(cx, cz, 3, 3, BlockId.COBBLESTONE_MOSSY);
    for (let y = by + 1; y <= by + 8; y++) {
      for (let z = cz - 2; z <= cz + 2; z++) {
        for (let x = cx - 2; x <= cx + 2; x++) {
          const edge = Math.abs(x - cx) === 2 || Math.abs(z - cz) === 2;
          if (!edge) continue;
          if (y <= by + 2 && x === cx && z === cz + 2) continue; // Door
          if ((y === by + 3 || y === by + 6) && (x === cx || z === cz)) {
            this.set(x, y, z, BlockId.GLASS);
          } else {
            const mossy = (x + y + z) % 3 === 0;
            this.set(x, y, z, mossy ? BlockId.STONEBRICK_MOSSY : BlockId.STONEBRICK);
          }
        }
      }
    }
    // Battlements
    for (let z = cz - 3; z <= cz + 3; z++) {
      for (let x = cx - 3; x <= cx + 3; x++) {
        this.set(x, by + 9, z, BlockId.STONEBRICK);
        const rim = Math.abs(x - cx) === 3 || Math.abs(z - cz) === 3;
        if (rim && (x + z) % 2 === 0) {
          this.set(x, by + 10, z, BlockId.STONEBRICK_MOSSY);
        }
      }
    }
    this.set(cx, by + 10, cz, BlockId.TORCH);
    this.set(cx + 1, by + 1, cz - 1, BlockId.CHEST);
    this.set(cx - 1, by + 1, cz - 1, BlockId.FURNACE);
  }

  // 3. Minecraft Sandstone Desert Pyramid with Diamond + TNT Treasure
  private buildSandstonePyramid(cx: number, cz: number) {
    const by = this.flattenFoundation(cx, cz, 5, 5, BlockId.SANDSTONE);
    for (let layer = 0; layer < 5; layer++) {
      const r = 5 - layer;
      const y = by + 1 + layer;
      for (let z = cz - r; z <= cz + r; z++) {
        for (let x = cx - r; x <= cx + r; x++) {
          const border = Math.abs(x - cx) === r || Math.abs(z - cz) === r;
          if (layer < 3 && !border) continue; // Hollow chamber inside!
          if (layer <= 1 && z === cz + r && x === cx) continue; // Entry
          this.set(
            x,
            y,
            z,
            layer === 2 ? BlockId.CHISELED_SANDSTONE : BlockId.SANDSTONE
          );
        }
      }
    }
    this.set(cx, by + 1, cz, BlockId.DIAMOND_BLOCK);
    this.set(cx + 1, by + 1, cz, BlockId.MOONSTONE_EXPLOSIVE);
    this.set(cx - 1, by + 1, cz, BlockId.CHEST);
    this.set(cx, by + 2, cz, BlockId.TORCH);
  }

  // 4. Bloxd.io Ruined Obsidian + Moonstone Shrine Portal
  private buildMoonstoneShrinePortal(cx: number, cz: number) {
    const by = this.flattenFoundation(cx, cz, 3, 3, BlockId.END_STONE);
    for (let y = by + 1; y <= by + 5; y++) {
      this.set(cx - 2, y, cz, BlockId.OBSIDIAN);
      this.set(cx + 2, y, cz, BlockId.OBSIDIAN);
    }
    for (let x = cx - 2; x <= cx + 2; x++) {
      this.set(x, by + 1, cz, BlockId.OBSIDIAN);
      this.set(x, by + 5, cz, BlockId.OBSIDIAN);
    }
    this.set(cx - 3, by + 1, cz - 2, BlockId.MOONSTONE_BLOCK);
    this.set(cx - 3, by + 2, cz - 2, BlockId.TORCH);
    this.set(cx + 3, by + 1, cz - 2, BlockId.MOONSTONE_BLOCK);
    this.set(cx + 3, by + 2, cz - 2, BlockId.TORCH);
    this.set(cx, by + 1, cz + 2, BlockId.CHEST);
    this.set(cx + 1, by + 1, cz + 2, BlockId.LAVA);
  }

  // 5. Bloxd-style Colored Wool BedWars Mini-Fortress Landmark
  private buildBridgeOverPond(cx: number, cz: number) {
    const by = this.flattenFoundation(cx, cz, 3, 3, BlockId.PLANKS_CHERRY);
    for (let x = cx - 2; x <= cx + 2; x++) {
      this.set(x, by + 1, cz - 2, BlockId.RED_WOOL);
      this.set(x, by + 1, cz + 2, BlockId.BLUE_WOOL);
    }
    this.set(cx, by + 1, cz, BlockId.MOONSTONE_BLOCK);
    this.set(cx, by + 2, cz, BlockId.TORCH);
    this.set(cx - 2, by + 1, cz, BlockId.CRAFTING_TABLE);
  }

  public buildParkourCourse(): {
    startX: number;
    startY: number;
    startZ: number;
    dirtyChunks: Array<[number, number]>;
  } {
    const startX = 48;
    const startZ = 48;
    const baseY = this.getSurfaceY(startX, startZ) + 2;

    // Starting Gold Pad right near spawn
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        this.set(startX + dx, baseY, startZ + dz, BlockId.STONEBRICK);
      }
    }
    this.set(startX, baseY, startZ, BlockId.GOLD_CHECKPOINT);
    this.set(startX - 1, baseY + 1, startZ - 1, BlockId.TORCH);
    this.set(startX + 1, baseY + 1, startZ - 1, BlockId.TORCH);

    const nodes: Array<{ x: number; y: number; z: number; block: BlockNumericId }> = [
      { x: 48, y: baseY + 1, z: 44, block: BlockId.PLANKS_MAPLE },
      { x: 48, y: baseY + 2, z: 40, block: BlockId.GLASS },
      { x: 51, y: baseY + 3, z: 37, block: BlockId.RED_WOOL },
      { x: 54, y: baseY + 3, z: 34, block: BlockId.GOLD_CHECKPOINT }, // Checkpoint 1
      { x: 57, y: baseY + 4, z: 31, block: BlockId.PLANKS_CHERRY },
      { x: 60, y: baseY + 5, z: 29, block: BlockId.BLUE_WOOL },
      { x: 63, y: baseY + 6, z: 27, block: BlockId.GLASS },
      { x: 66, y: baseY + 6, z: 25, block: BlockId.GOLD_CHECKPOINT }, // Checkpoint 2
      { x: 69, y: baseY + 7, z: 28, block: BlockId.GREEN_WOOL },
      { x: 71, y: baseY + 8, z: 32, block: BlockId.MOONSTONE_BLOCK },
      { x: 73, y: baseY + 9, z: 36, block: BlockId.DIAMOND_BLOCK },
    ];

    for (const n of nodes) {
      this.set(n.x, n.y, n.z, n.block);
      if (n.block === BlockId.GOLD_CHECKPOINT) {
        this.set(n.x + 1, n.y, n.z, BlockId.STONEBRICK);
        this.set(n.x + 1, n.y + 1, n.z, BlockId.TORCH);
      }
    }

    // Finish Emerald Platform
    const fx = 75;
    const fy = baseY + 10;
    const fz = 40;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        this.set(fx + dx, fy, fz + dz, BlockId.GOLD_CHECKPOINT);
      }
    }
    this.set(fx, fy, fz, BlockId.EMERALD_FINISH);
    this.set(fx - 1, fy + 1, fz - 1, BlockId.TORCH);
    this.set(fx + 1, fy + 1, fz + 1, BlockId.TORCH);

    const dirtyChunks: Array<[number, number]> = [];
    for (let cz = 1; cz < WORLD_SIZE_Z / CHUNK_SIZE; cz++) {
      for (let cx = 1; cx < WORLD_SIZE_X / CHUNK_SIZE; cx++) {
        dirtyChunks.push([cx, cz]);
      }
    }

    return { startX: startX + 0.5, startY: baseY + 1.2, startZ: startZ + 0.5, dirtyChunks };
  }
}

// =========================================================================
// TEXTURE ATLAS BUILDER (Supports Official Defaults + Custom .zip/.png Override!)
// =========================================================================

export interface VoxelAtlasHandle {
  texture: THREE.CanvasTexture;
  tileIndexMap: Map<string, number>;
  gridCols: number;
  applyCustomZip: (zipFile: File) => Promise<number>;
  applyCustomPngFiles: (files: FileList | File[]) => Promise<number>;
  resetToDefault: () => Promise<void>;
  dispose: () => void;
}

const ALL_BLOCK_TEX_FILES = Array.from(
  new Set(
    Object.values(BLOCK_DEFS)
      .flatMap((d) => [d.topTex, d.sideTex, d.bottomTex])
      .filter(Boolean)
  )
);

function loadImgFromUrl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function createVoxelAtlas(maxAnisotropy: number): Promise<VoxelAtlasHandle> {
  const tilePx = 16;
  const gridCols = 16;
  const canvas = document.createElement('canvas');
  canvas.width = tilePx * gridCols;
  canvas.height = tilePx * gridCols;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const tileIndexMap = new Map<string, number>();
  ALL_BLOCK_TEX_FILES.forEach((file, idx) => tileIndexMap.set(file, idx));

  const drawFallbackTile = (idx: number, hex: string) => {
    const tx = (idx % gridCols) * tilePx;
    const ty = Math.floor(idx / gridCols) * tilePx;
    ctx.fillStyle = hex;
    ctx.fillRect(tx, ty, tilePx, tilePx);
    // Crisp 16x16 procedural pixel noise for authentic voxel feel
    for (let py = 0; py < tilePx; py++) {
      for (let px = 0; px < tilePx; px++) {
        const n = ((px * 37 + py * 53 + idx * 17) & 15) / 15;
        if (n > 0.65) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(tx + px, ty + py, 1, 1);
        } else if (n < 0.28) {
          ctx.fillStyle = 'rgba(0,0,0,0.14)';
          ctx.fillRect(tx + px, ty + py, 1, 1);
        }
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.strokeRect(tx + 0.5, ty + 0.5, tilePx - 1, tilePx - 1);
  };

  // Pre-seed fallback colors immediately so atlas is valid on frame 1
  Object.values(BLOCK_DEFS).forEach((d) => {
    [d.topTex, d.sideTex, d.bottomTex].forEach((f) => {
      if (!f) return;
      const idx = tileIndexMap.get(f);
      if (idx !== undefined) drawFallbackTile(idx, d.fallbackColor);
    });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.needsUpdate = true;

  const loadDefaults = async () => {
    await Promise.all(
      ALL_BLOCK_TEX_FILES.map(async (file) => {
        const idx = tileIndexMap.get(file);
        if (idx === undefined) return;
        const img = await loadImgFromUrl(getTextureUrl(file));
        if (!img) return;
        const tx = (idx % gridCols) * tilePx;
        const ty = Math.floor(idx / gridCols) * tilePx;
        ctx.clearRect(tx, ty, tilePx, tilePx);
        ctx.drawImage(img, tx, ty, tilePx, tilePx);
      })
    );
    texture.needsUpdate = true;
  };

  await loadDefaults();

  const applyCustomZip = async (zipFile: File): Promise<number> => {
    const zip = await JSZip.loadAsync(await zipFile.arrayBuffer());
    const entries = Object.values(zip.files).filter((e) => !e.dir && /\.png$/i.test(e.name));
    const byBasename = new Map<string, JSZip.JSZipObject>();
    entries.forEach((e) => {
      const base = (e.name.split('/').pop() || e.name).toLowerCase();
      byBasename.set(base, e);
    });

    let replaced = 0;
    await Promise.all(
      ALL_BLOCK_TEX_FILES.map(async (file) => {
        const idx = tileIndexMap.get(file);
        if (idx === undefined) return;
        const hit = byBasename.get(file.toLowerCase());
        if (!hit) return;
        const blob = await hit.async('blob');
        const objUrl = URL.createObjectURL(blob);
        const img = await loadImgFromUrl(objUrl);
        URL.revokeObjectURL(objUrl);
        if (!img) return;
        const tx = (idx % gridCols) * tilePx;
        const ty = Math.floor(idx / gridCols) * tilePx;
        ctx.clearRect(tx, ty, tilePx, tilePx);
        ctx.drawImage(img, tx, ty, tilePx, tilePx);
        replaced++;
      })
    );
    texture.needsUpdate = true;
    return replaced;
  };

  const applyCustomPngFiles = async (files: FileList | File[]): Promise<number> => {
    const arr = Array.from(files).filter((f) => /\.png$/i.test(f.name));
    if (arr.length === 0) return 0;

    const byName = new Map<string, File>();
    arr.forEach((f) => byName.set(f.name.toLowerCase(), f));

    let replaced = 0;
    // Direct filename matches first, or if only 1 PNG is uploaded apply to STONEBRICK/GRASS/WOOD preview blocks or matching names
    await Promise.all(
      ALL_BLOCK_TEX_FILES.map(async (file) => {
        const idx = tileIndexMap.get(file);
        if (idx === undefined) return;
        const hit = byName.get(file.toLowerCase());
        if (!hit) return;
        const objUrl = URL.createObjectURL(hit);
        const img = await loadImgFromUrl(objUrl);
        URL.revokeObjectURL(objUrl);
        if (!img) return;
        const tx = (idx % gridCols) * tilePx;
        const ty = Math.floor(idx / gridCols) * tilePx;
        ctx.clearRect(tx, ty, tilePx, tilePx);
        ctx.drawImage(img, tx, ty, tilePx, tilePx);
        replaced++;
      })
    );

    // If user picked custom PNG(s) with arbitrary names (e.g. my_custom_block.png), paint sequentially onto showcase blocks (Stonebricks, Planks, Wool)
    if (replaced === 0) {
      const showcaseTargets = ['stonebrick.png', 'planks_maple.png', 'grass_top.png', 'diamond_block.png', 'gold_block.png', 'emerald_block.png'];
      for (let i = 0; i < Math.min(arr.length, showcaseTargets.length); i++) {
        const idx = tileIndexMap.get(showcaseTargets[i]);
        if (idx === undefined) continue;
        const objUrl = URL.createObjectURL(arr[i]);
        const img = await loadImgFromUrl(objUrl);
        URL.revokeObjectURL(objUrl);
        if (!img) continue;
        const tx = (idx % gridCols) * tilePx;
        const ty = Math.floor(idx / gridCols) * tilePx;
        ctx.clearRect(tx, ty, tilePx, tilePx);
        ctx.drawImage(img, tx, ty, tilePx, tilePx);
        replaced++;
      }
    }

    texture.needsUpdate = true;
    return replaced;
  };

  return {
    texture,
    tileIndexMap,
    gridCols,
    applyCustomZip,
    applyCustomPngFiles,
    resetToDefault: loadDefaults,
    dispose: () => texture.dispose(),
  };
}

// =========================================================================
// CHUNK MESH BUILDER WITH VOXEL AMBIENT OCCLUSION + SHADERS-LITE VERTEX LIGHT
// =========================================================================

interface FaceDir {
  nx: number;
  ny: number;
  nz: number;
  shade: number;
  corners: [number, number, number][];
  uvs: [number, number][];
}

// Counter-clockwise quad winding matching Three.js FrontSide
const FACES: Array<FaceDir & { sideKey: 'topTex' | 'bottomTex' | 'sideTex' }> = [
  {
    sideKey: 'topTex',
    nx: 0,
    ny: 1,
    nz: 0,
    shade: 1.0,
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    sideKey: 'bottomTex',
    nx: 0,
    ny: -1,
    nz: 0,
    shade: 0.74,
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    sideKey: 'sideTex',
    nx: 1,
    ny: 0,
    nz: 0,
    shade: 0.88,
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    sideKey: 'sideTex',
    nx: -1,
    ny: 0,
    nz: 0,
    shade: 0.85,
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    sideKey: 'sideTex',
    nx: 0,
    ny: 0,
    nz: 1,
    shade: 0.93,
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    sideKey: 'sideTex',
    nx: 0,
    ny: 0,
    nz: -1,
    shade: 0.9,
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    uvs: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
];

export function buildChunkGeometries(
  world: VoxelWorld,
  cx: number,
  cz: number,
  atlas: VoxelAtlasHandle
): {
  opaqueGeo: THREE.BufferGeometry;
  alphaGeo: THREE.BufferGeometry;
  waterGeo: THREE.BufferGeometry;
} {
  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;

  const makeBucket = () => ({
    pos: [] as number[],
    norm: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    idx: [] as number[],
  });

  const opaque = makeBucket();
  const alpha = makeBucket();
  const water = makeBucket();

  const cols = atlas.gridCols;
  const tileUv = 1 / cols;
  const pad = tileUv * 0.015; // anti-bleed UV inset

  const isOccluding = (x: number, y: number, z: number) => {
    const id = world.get(x, y, z);
    const def = BLOCK_DEFS[id];
    return Boolean(def && def.solid && !def.transparent);
  };

  const pushQuad = (
    bucket: ReturnType<typeof makeBucket>,
    corners: [number, number, number][],
    nx: number,
    ny: number,
    nz: number,
    texName: string,
    uvCoords: [number, number][],
    vertexShades: [number, number, number, number],
    emissiveBoost: number
  ) => {
    const baseVertex = bucket.pos.length / 3;
    const tIdx = atlas.tileIndexMap.get(texName) ?? 0;
    const tx = tIdx % cols;
    const ty = Math.floor(tIdx / cols);
    const u0 = tx * tileUv + pad;
    const u1 = (tx + 1) * tileUv - pad;
    const vTop = 1 - ty * tileUv - pad;
    const vBot = 1 - (ty + 1) * tileUv + pad;

    for (let i = 0; i < 4; i++) {
      bucket.pos.push(corners[i][0], corners[i][1], corners[i][2]);
      bucket.norm.push(nx, ny, nz);
      const u = uvCoords[i][0] === 0 ? u0 : u1;
      const v = uvCoords[i][1] === 0 ? vBot : vTop;
      bucket.uv.push(u, v);
      const cVal = Math.min(1.35, vertexShades[i] + emissiveBoost);
      bucket.col.push(cVal, cVal, cVal);
    }

    bucket.idx.push(
      baseVertex,
      baseVertex + 1,
      baseVertex + 2,
      baseVertex,
      baseVertex + 2,
      baseVertex + 3
    );
  };

  for (let y = 0; y < WORLD_SIZE_Y; y++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = startZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        const id = world.get(wx, y, wz);
        if (id === BlockId.AIR) continue;
        const def = BLOCK_DEFS[id];
        if (!def) continue;

        // Cross plants (Torch / Poppy / Allium)
        if (def.crossMesh) {
          const s = id === BlockId.TORCH ? 0.34 : 0.42;
          const h = id === BlockId.TORCH ? 0.72 : 0.8;
          const ox = wx + 0.5;
          const oz = wz + 0.5;
          const boost = def.emissive ? 0.35 : 0;
          const p1: [number, number, number][] = [
            [ox - s, y, oz - s],
            [ox + s, y, oz + s],
            [ox + s, y + h, oz + s],
            [ox - s, y + h, oz - s],
          ];
          const p2: [number, number, number][] = [
            [ox - s, y, oz + s],
            [ox + s, y, oz - s],
            [ox + s, y + h, oz - s],
            [ox - s, y + h, oz + s],
          ];
          const uvs: [number, number][] = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ];
          pushQuad(alpha, p1, 0, 1, 0, def.sideTex, uvs, [1, 1, 1, 1], boost);
          pushQuad(alpha, p2, 0, 1, 0, def.sideTex, uvs, [1, 1, 1, 1], boost);
          continue;
        }

        const bucket = def.liquid && def.transparent ? water : def.transparent ? alpha : opaque;
        const boost = def.emissive ? 0.25 : 0;

        for (const f of FACES) {
          const nbx = wx + f.nx;
          const nby = y + f.ny;
          const nbz = wz + f.nz;
          const nbId = world.get(nbx, nby, nbz);
          const nbDef = BLOCK_DEFS[nbId];

          if (def.liquid) {
            if (nbId === id || (nbDef && !nbDef.transparent)) continue;
          } else if (def.transparent) {
            if (nbId === id || (nbDef && !nbDef.transparent)) continue;
          } else {
            if (nbDef && nbDef.solid && !nbDef.transparent) continue;
          }

          // Top of water drops slightly by 0.12 for crisp shoreline shader feel
          const yTopShift = def.liquid && f.ny === 1 ? -0.12 : 0;
          const worldCorners: [number, number, number][] = f.corners.map(([cx0, cy0, cz0]) => [
            wx + cx0,
            y + cy0 + (cy0 === 1 ? yTopShift : 0),
            wz + cz0,
          ]);

          // Simple per-corner voxel AO on solid faces
          const shades: [number, number, number, number] = [f.shade, f.shade, f.shade, f.shade];
          if (!def.transparent) {
            for (let ci = 0; ci < 4; ci++) {
              const [vx, vy, vz] = f.corners[ci];
              const ox = vx === 0 ? -1 : 1;
              const oy = vy === 0 ? -1 : 1;
              const oz = vz === 0 ? -1 : 1;
              let occ = 0;
              if (f.ny !== 0) {
                if (isOccluding(wx + ox, y + f.ny, wz)) occ++;
                if (isOccluding(wx, y + f.ny, wz + oz)) occ++;
                if (isOccluding(wx + ox, y + f.ny, wz + oz)) occ++;
              } else if (f.nx !== 0) {
                if (isOccluding(wx + f.nx, y + oy, wz)) occ++;
                if (isOccluding(wx + f.nx, y, wz + oz)) occ++;
                if (isOccluding(wx + f.nx, y + oy, wz + oz)) occ++;
              } else {
                if (isOccluding(wx + ox, y, wz + f.nz)) occ++;
                if (isOccluding(wx, y + oy, wz + f.nz)) occ++;
                if (isOccluding(wx + ox, y + oy, wz + f.nz)) occ++;
              }
              shades[ci] = f.shade * (1 - occ * 0.08);
            }
          }

          pushQuad(
            bucket,
            worldCorners,
            f.nx,
            f.ny,
            f.nz,
            def[f.sideKey],
            f.uvs,
            shades,
            boost
          );
        }
      }
    }
  }

  const toGeo = (b: ReturnType<typeof makeBucket>) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    geo.setIndex(b.idx);
    geo.computeBoundingSphere();
    return geo;
  };

  return {
    opaqueGeo: toGeo(opaque),
    alphaGeo: toGeo(alpha),
    waterGeo: toGeo(water),
  };
}
