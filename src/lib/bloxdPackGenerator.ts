import JSZip from 'jszip';

export type TintMode = 'full' | 'ore-veins' | 'grass-side' | 'barrel-top';

export interface FoodBarrelItem {
  name: string;
  prefix: string;
  color: string;
}

export interface BaseVariant {
  file: string;
  name: string;
  color: string;
}

export interface BaseConfig {
  id: string;
  displayName: string;
  targetFile: string;
  baseHint: string;
  isGlass?: boolean;
  tintMode?: TintMode;
  variants: BaseVariant[];
}

export interface StandaloneBlock {
  name: string;
  file: string;
  category: 'workstations' | 'chests' | 'nature' | 'building' | 'utility';
}

// 100% verified against official Bloxdy/texture-packs (default/textures & default2/textures)
export const FOOD_BARREL_ITEMS: FoodBarrelItem[] = [
  { name: 'Apple', prefix: 'apple_block', color: '#ef4444' },
  { name: 'Banana', prefix: 'banana_block', color: '#facc15' },
  { name: 'Beetroot', prefix: 'beetroot_block', color: '#be123c' },
  { name: 'Carrot', prefix: 'carrot_block', color: '#f97316' },
  { name: 'Cherry', prefix: 'cherry_block', color: '#fb7185' },
  { name: 'Chili Pepper', prefix: 'chili_pepper_block', color: '#dc2626' },
  { name: 'Coconut', prefix: 'coconut_block', color: '#a16207' },
  { name: 'Corn', prefix: 'corn_block', color: '#fde047' },
  { name: 'Mango', prefix: 'mango_block', color: '#fb923c' },
  { name: 'Pear', prefix: 'pear_block', color: '#84cc16' },
  { name: 'Plum', prefix: 'plum_block', color: '#a855f7' },
];

export const BASE_CONFIGS: BaseConfig[] = [
  {
    id: 'planks',
    displayName: 'Wood Planks',
    targetFile: 'planks_maple.png',
    baseHint: 'Neutral grayscale planks base — generates all 28 official Bloxd planks',
    variants: [
      { file: 'planks_maple.png', name: 'Maple Planks', color: '#c6935a' },
      { file: 'planks_pine.png', name: 'Pine Planks', color: '#8c603e' },
      { file: 'planks_plum.png', name: 'Plum Planks', color: '#7a3e5c' },
      { file: 'planks_cedar.png', name: 'Cedar Planks', color: '#b84f33' },
      { file: 'planks_aspen.png', name: 'Aspen Planks', color: '#f3e7c4' },
      { file: 'planks_jungle.png', name: 'Jungle Planks', color: '#b37340' },
      { file: 'planks_palm.png', name: 'Palm Planks', color: '#e2b86e' },
      { file: 'planks_pear.png', name: 'Pear Planks', color: '#c8b965' },
      { file: 'planks_cherry.png', name: 'Cherry Planks', color: '#ff7081' },
      { file: 'planks_spectral.png', name: 'Spectral Planks', color: '#38bdf8' },
      { file: 'planks_mango.png', name: 'Mango Planks', color: '#ff8c33' },
      { file: 'planks_elm.png', name: 'Elm Planks', color: '#a16207' },
      { file: 'white_planks.png', name: 'White Planks', color: '#f8fafc' },
      { file: 'light_gray_planks.png', name: 'Light Gray Planks', color: '#cbd5e1' },
      { file: 'gray_planks.png', name: 'Gray Planks', color: '#64748b' },
      { file: 'black_planks.png', name: 'Black Planks', color: '#1e293b' },
      { file: 'brown_planks.png', name: 'Brown Planks', color: '#854d0e' },
      { file: 'red_planks.png', name: 'Red Planks', color: '#ef4444' },
      { file: 'orange_planks.png', name: 'Orange Planks', color: '#f97316' },
      { file: 'yellow_planks.png', name: 'Yellow Planks', color: '#eab308' },
      { file: 'lime_planks.png', name: 'Lime Planks', color: '#84cc16' },
      { file: 'green_planks.png', name: 'Green Planks', color: '#22c55e' },
      { file: 'cyan_planks.png', name: 'Cyan Planks', color: '#06b6d4' },
      { file: 'light_blue_planks.png', name: 'Light Blue Planks', color: '#38bdf8' },
      { file: 'blue_planks.png', name: 'Blue Planks', color: '#3b82f6' },
      { file: 'purple_planks.png', name: 'Purple Planks', color: '#a855f7' },
      { file: 'magenta_planks.png', name: 'Magenta Planks', color: '#d946ef' },
      { file: 'pink_planks.png', name: 'Pink Planks', color: '#f472b6' },
    ],
  },
  {
    id: 'logs',
    displayName: 'Tree Logs',
    targetFile: 'log_maple.png',
    baseHint: 'Neutral grayscale bark base — generates all 12 official Bloxd logs',
    variants: [
      { file: 'log_maple.png', name: 'Maple Log', color: '#9c6639' },
      { file: 'log_pine.png', name: 'Pine Log', color: '#784b2e' },
      { file: 'log_plum.png', name: 'Plum Log', color: '#6b334f' },
      { file: 'log_cedar.png', name: 'Cedar Log', color: '#a64124' },
      { file: 'log_aspen.png', name: 'Aspen Log', color: '#f1f5f9' },
      { file: 'log_jungle.png', name: 'Jungle Log', color: '#8d5328' },
      { file: 'log_palm.png', name: 'Palm Log', color: '#c49755' },
      { file: 'log_pear.png', name: 'Pear Log', color: '#9ca344' },
      { file: 'log_cherry.png', name: 'Cherry Log', color: '#f43f5e' },
      { file: 'log_spectral.png', name: 'Spectral Log', color: '#06b6d4' },
      { file: 'log_mango.png', name: 'Mango Log', color: '#ea580c' },
      { file: 'log_elm.png', name: 'Elm Log', color: '#713f12' },
    ],
  },
  {
    id: 'stripped_logs',
    displayName: 'Stripped Logs',
    targetFile: 'stripped_maple_log.png',
    baseHint: 'Neutral grayscale stripped wood base — generates all 12 official stripped logs',
    variants: [
      { file: 'stripped_maple_log.png', name: 'Stripped Maple', color: '#c99762' },
      { file: 'stripped_pine_log.png', name: 'Stripped Pine', color: '#9a6c47' },
      { file: 'stripped_plum_log.png', name: 'Stripped Plum', color: '#884a6a' },
      { file: 'stripped_cedar_log.png', name: 'Stripped Cedar', color: '#ba583a' },
      { file: 'stripped_aspen_log.png', name: 'Stripped Aspen', color: '#f5edd6' },
      { file: 'stripped_jungle_log.png', name: 'Stripped Jungle', color: '#ab6b3a' },
      { file: 'stripped_palm_log.png', name: 'Stripped Palm', color: '#d8ad62' },
      { file: 'stripped_pear_log.png', name: 'Stripped Pear', color: '#b5ab58' },
      { file: 'stripped_cherry_log.png', name: 'Stripped Cherry', color: '#f66377' },
      { file: 'stripped_spectral_log.png', name: 'Stripped Spectral', color: '#38bdf8' },
      { file: 'stripped_mango_log.png', name: 'Stripped Mango', color: '#f5822a' },
      { file: 'stripped_elm_log.png', name: 'Stripped Elm', color: '#a16207' },
    ],
  },
  {
    id: 'leaves',
    displayName: 'Leaves (Standard, Autumn, Fruity & Cone)',
    targetFile: 'leaves_maple.png',
    baseHint: 'One neutral grayscale leaf base — generates all 21 official leaves including Fruity & Pine Cone',
    variants: [
      { file: 'leaves_maple.png', name: 'Maple Leaves', color: '#22c55e' },
      { file: 'leaves_pine.png', name: 'Pine Leaves', color: '#15803d' },
      { file: 'leaves_plum.png', name: 'Plum Leaves', color: '#4d7c0f' },
      { file: 'leaves_cedar.png', name: 'Cedar Leaves', color: '#166534' },
      { file: 'leaves_aspen.png', name: 'Aspen Leaves', color: '#84cc16' },
      { file: 'leaves_jungle.png', name: 'Jungle Leaves', color: '#16a34a' },
      { file: 'leaves_palm.png', name: 'Palm Leaves', color: '#65a30d' },
      { file: 'leaves_pear.png', name: 'Pear Leaves', color: '#a3e635' },
      { file: 'leaves_cherry.png', name: 'Cherry Leaves', color: '#f472b6' },
      { file: 'leaves_spectral.png', name: 'Spectral Leaves', color: '#2dd4bf' },
      { file: 'leaves_mango.png', name: 'Mango Leaves', color: '#4ade80' },
      { file: 'leaves_elm.png', name: 'Elm Leaves', color: '#10b981' },
      { file: 'leaves_maple_autumn.png', name: 'Autumn Maple Leaves', color: '#f97316' },
      { file: 'leaves_aspen_autumn.png', name: 'Autumn Aspen Leaves', color: '#eab308' },
      { file: 'leaves_maple_fruity.png', name: 'Fruity Maple Leaves', color: '#ef4444' },
      { file: 'leaves_cherry_fruity.png', name: 'Fruity Cherry Leaves', color: '#fb7185' },
      { file: 'leaves_mango_fruity.png', name: 'Fruity Mango Leaves', color: '#fb923c' },
      { file: 'leaves_palm_fruity.png', name: 'Fruity Palm Leaves', color: '#854d0e' },
      { file: 'leaves_pear_fruity.png', name: 'Fruity Pear Leaves', color: '#bef264' },
      { file: 'leaves_plum_fruity.png', name: 'Fruity Plum Leaves', color: '#a855f7' },
      { file: 'leaves_pine_cone.png', name: 'Pine Cone Leaves', color: '#14532d' },
    ],
  },
  {
    id: 'wool',
    displayName: 'Wool (All Official Colors)',
    targetFile: 'wool_colored_white.png',
    baseHint: 'Neutral grayscale wool base — generates all 17 official wool files',
    variants: [
      { file: 'wool_colored_white.png', name: 'White Wool', color: '#f8fafc' },
      { file: 'wool_colored_light_blue.png', name: 'Light Blue Wool', color: '#38bdf8' },
      { file: 'wool_colored_blue.png', name: 'Blue Wool', color: '#2563eb' },
      { file: 'wool_colored_silver.png', name: 'Silver Wool', color: '#cbd5e1' },
      { file: 'wool_colored_light_grey.png', name: 'Light Grey Wool', color: '#94a3b8' },
      { file: 'wool_colored_gray.png', name: 'Gray Wool', color: '#475569' },
      { file: 'wool_colored_black.png', name: 'Black Wool', color: '#0f172a' },
      { file: 'wool_colored_brown.png', name: 'Brown Wool', color: '#78350f' },
      { file: 'wool_colored_red.png', name: 'Red Wool', color: '#ef4444' },
      { file: 'wool_colored_orange.png', name: 'Orange Wool', color: '#f97316' },
      { file: 'wool_colored_yellow.png', name: 'Yellow Wool', color: '#facc15' },
      { file: 'wool_colored_lime.png', name: 'Lime Wool', color: '#84cc16' },
      { file: 'wool_colored_green.png', name: 'Green Wool', color: '#22c55e' },
      { file: 'wool_colored_cyan.png', name: 'Cyan Wool', color: '#06b6d4' },
      { file: 'wool_colored_purple.png', name: 'Purple Wool', color: '#a855f7' },
      { file: 'wool_colored_magenta.png', name: 'Magenta Wool', color: '#d946ef' },
      { file: 'wool_colored_pink.png', name: 'Pink Wool', color: '#f472b6' },
    ],
  },
  {
    id: 'concrete',
    displayName: 'Concrete (16 Colors)',
    targetFile: 'white_concrete.png',
    baseHint: 'Neutral grayscale concrete base — generates all 16 concrete colors',
    variants: [
      { file: 'white_concrete.png', name: 'White Concrete', color: '#f8fafc' },
      { file: 'light_gray_concrete.png', name: 'Light Gray Concrete', color: '#94a3b8' },
      { file: 'gray_concrete.png', name: 'Gray Concrete', color: '#475569' },
      { file: 'black_concrete.png', name: 'Black Concrete', color: '#0f172a' },
      { file: 'brown_concrete.png', name: 'Brown Concrete', color: '#713f12' },
      { file: 'red_concrete.png', name: 'Red Concrete', color: '#dc2626' },
      { file: 'orange_concrete.png', name: 'Orange Concrete', color: '#ea580c' },
      { file: 'yellow_concrete.png', name: 'Yellow Concrete', color: '#eab308' },
      { file: 'lime_concrete.png', name: 'Lime Concrete', color: '#65a30d' },
      { file: 'green_concrete.png', name: 'Green Concrete', color: '#16a34a' },
      { file: 'cyan_concrete.png', name: 'Cyan Concrete', color: '#0891b2' },
      { file: 'light_blue_concrete.png', name: 'Light Blue Concrete', color: '#0284c7' },
      { file: 'blue_concrete.png', name: 'Blue Concrete', color: '#2563eb' },
      { file: 'purple_concrete.png', name: 'Purple Concrete', color: '#7e22ce' },
      { file: 'magenta_concrete.png', name: 'Magenta Concrete', color: '#c026d3' },
      { file: 'pink_concrete.png', name: 'Pink Concrete', color: '#ec4899' },
    ],
  },
  {
    id: 'glass',
    displayName: 'Plain Glass (Alpha Locked)',
    targetFile: 'glass.png',
    baseHint: 'Neutral grayscale glass base — alpha transparency stays preserved',
    isGlass: true,
    variants: [
      { file: 'glass.png', name: 'Clear Glass', color: '#e2e8f0' },
      { file: 'glass_white.png', name: 'White Glass', color: '#ffffff' },
      { file: 'glass_light_gray.png', name: 'Light Gray Glass', color: '#94a3b8' },
      { file: 'glass_gray.png', name: 'Gray Glass', color: '#475569' },
      { file: 'glass_black.png', name: 'Black Glass', color: '#1e293b' },
      { file: 'glass_brown.png', name: 'Brown Glass', color: '#854d0e' },
      { file: 'glass_red.png', name: 'Red Glass', color: '#ef4444' },
      { file: 'glass_orange.png', name: 'Orange Glass', color: '#f97316' },
      { file: 'glass_yellow.png', name: 'Yellow Glass', color: '#facc15' },
      { file: 'glass_lime.png', name: 'Lime Glass', color: '#84cc16' },
      { file: 'glass_green.png', name: 'Green Glass', color: '#22c55e' },
      { file: 'glass_cyan.png', name: 'Cyan Glass', color: '#06b6d4' },
      { file: 'glass_light_blue.png', name: 'Light Blue Glass', color: '#38bdf8' },
      { file: 'glass_blue.png', name: 'Blue Glass', color: '#3b82f6' },
      { file: 'glass_purple.png', name: 'Purple Glass', color: '#a855f7' },
      { file: 'glass_magenta.png', name: 'Magenta Glass', color: '#d946ef' },
      { file: 'glass_pink.png', name: 'Pink Glass', color: '#f472b6' },
    ],
  },
  {
    id: 'patterned_glass',
    displayName: 'Patterned Glass (Alpha Locked)',
    targetFile: 'patterned_glass_white.png',
    baseHint: 'Neutral grayscale patterned glass — generates all 16 official colors',
    isGlass: true,
    variants: [
      { file: 'patterned_glass_white.png', name: 'White Patterned', color: '#f8fafc' },
      { file: 'patterned_glass_black.png', name: 'Black Patterned', color: '#1e293b' },
      { file: 'patterned_glass_blue.png', name: 'Blue Patterned', color: '#3b82f6' },
      { file: 'patterned_glass_brown.png', name: 'Brown Patterned', color: '#854d0e' },
      { file: 'patterned_glass_cyan.png', name: 'Cyan Patterned', color: '#06b6d4' },
      { file: 'patterned_glass_gray.png', name: 'Gray Patterned', color: '#64748b' },
      { file: 'patterned_glass_green.png', name: 'Green Patterned', color: '#22c55e' },
      { file: 'patterned_glass_light_blue.png', name: 'Light Blue Patterned', color: '#38bdf8' },
      { file: 'patterned_glass_light_gray.png', name: 'Light Gray Patterned', color: '#cbd5e1' },
      { file: 'patterned_glass_lime.png', name: 'Lime Patterned', color: '#84cc16' },
      { file: 'patterned_glass_magenta.png', name: 'Magenta Patterned', color: '#d946ef' },
      { file: 'patterned_glass_orange.png', name: 'Orange Patterned', color: '#f97316' },
      { file: 'patterned_glass_pink.png', name: 'Pink Patterned', color: '#f472b6' },
      { file: 'patterned_glass_purple.png', name: 'Purple Patterned', color: '#a855f7' },
      { file: 'patterned_glass_red.png', name: 'Red Patterned', color: '#ef4444' },
      { file: 'patterned_glass_yellow.png', name: 'Yellow Patterned', color: '#facc15' },
    ],
  },
  {
    id: 'hardened_clay',
    displayName: 'Clay & Stained Terracotta',
    targetFile: 'hardened_clay.png',
    baseHint: 'Neutral grayscale clay base — generates clay & all 16 stained clay variants',
    variants: [
      { file: 'clay.png', name: 'Raw Clay', color: '#94a3b8' },
      { file: 'hardened_clay.png', name: 'Hardened Clay', color: '#b47459' },
      { file: 'hardened_clay_stained_white.png', name: 'White Clay', color: '#f8fafc' },
      { file: 'hardened_clay_stained_silver.png', name: 'Silver Clay', color: '#cbd5e1' },
      { file: 'hardened_clay_stained_gray.png', name: 'Gray Clay', color: '#64748b' },
      { file: 'hardened_clay_stained_black.png', name: 'Black Clay', color: '#1e293b' },
      { file: 'hardened_clay_stained_brown.png', name: 'Brown Clay', color: '#78350f' },
      { file: 'hardened_clay_stained_red.png', name: 'Red Clay', color: '#b91c1c' },
      { file: 'hardened_clay_stained_orange.png', name: 'Orange Clay', color: '#c2410c' },
      { file: 'hardened_clay_stained_yellow.png', name: 'Yellow Clay', color: '#ca8a04' },
      { file: 'hardened_clay_stained_lime.png', name: 'Lime Clay', color: '#65a30d' },
      { file: 'hardened_clay_stained_green.png', name: 'Green Clay', color: '#15803d' },
      { file: 'hardened_clay_stained_cyan.png', name: 'Cyan Clay', color: '#0e7490' },
      { file: 'hardened_clay_stained_light_blue.png', name: 'Light Blue Clay', color: '#0284c7' },
      { file: 'hardened_clay_stained_blue.png', name: 'Blue Clay', color: '#1d4ed8' },
      { file: 'hardened_clay_stained_purple.png', name: 'Purple Clay', color: '#7e22ce' },
      { file: 'hardened_clay_stained_magenta.png', name: 'Magenta Clay', color: '#a21caf' },
      { file: 'hardened_clay_stained_pink.png', name: 'Pink Clay', color: '#be185d' },
    ],
  },
  {
    id: 'glazed_terracotta',
    displayName: 'Glazed Terracotta (16 Colors)',
    targetFile: 'white_glazed_terracotta.png',
    baseHint: 'Neutral grayscale glazed tile base — generates all 16 official glazed terracotta blocks',
    variants: [
      { file: 'white_glazed_terracotta.png', name: 'White Ceramic', color: '#f8fafc' },
      { file: 'light_gray_glazed_terracotta.png', name: 'Light Gray Ceramic', color: '#cbd5e1' },
      { file: 'gray_glazed_terracotta.png', name: 'Gray Ceramic', color: '#64748b' },
      { file: 'black_glazed_terracotta.png', name: 'Black Ceramic', color: '#1e293b' },
      { file: 'brown_glazed_terracotta.png', name: 'Brown Ceramic', color: '#78350f' },
      { file: 'red_glazed_terracotta.png', name: 'Red Ceramic', color: '#ef4444' },
      { file: 'orange_glazed_terracotta.png', name: 'Orange Ceramic', color: '#f97316' },
      { file: 'yellow_glazed_terracotta.png', name: 'Yellow Ceramic', color: '#facc15' },
      { file: 'lime_glazed_terracotta.png', name: 'Lime Ceramic', color: '#84cc16' },
      { file: 'green_glazed_terracotta.png', name: 'Green Ceramic', color: '#22c55e' },
      { file: 'cyan_glazed_terracotta.png', name: 'Cyan Ceramic', color: '#06b6d4' },
      { file: 'light_blue_glazed_terracotta.png', name: 'Light Blue Ceramic', color: '#38bdf8' },
      { file: 'blue_glazed_terracotta.png', name: 'Blue Ceramic', color: '#3b82f6' },
      { file: 'purple_glazed_terracotta.png', name: 'Purple Ceramic', color: '#a855f7' },
      { file: 'magenta_glazed_terracotta.png', name: 'Magenta Ceramic', color: '#d946ef' },
      { file: 'pink_glazed_terracotta.png', name: 'Pink Ceramic', color: '#f472b6' },
    ],
  },
  {
    id: 'chalk',
    displayName: 'Chalk (All 17 Official)',
    targetFile: 'chalk.png',
    baseHint: 'Neutral grayscale chalk base — generates chalk & all 16 official chalk colors',
    variants: [
      { file: 'chalk.png', name: 'Default Chalk', color: '#f1f5f9' },
      { file: 'chalk_white.png', name: 'White Chalk', color: '#ffffff' },
      { file: 'chalk_light_gray.png', name: 'Light Gray Chalk', color: '#cbd5e1' },
      { file: 'chalk_gray.png', name: 'Gray Chalk', color: '#64748b' },
      { file: 'chalk_black.png', name: 'Black Chalk', color: '#1e293b' },
      { file: 'chalk_brown.png', name: 'Brown Chalk', color: '#78350f' },
      { file: 'chalk_red.png', name: 'Red Chalk', color: '#ef4444' },
      { file: 'chalk_orange.png', name: 'Orange Chalk', color: '#f97316' },
      { file: 'chalk_yellow.png', name: 'Yellow Chalk', color: '#facc15' },
      { file: 'chalk_lime.png', name: 'Lime Chalk', color: '#84cc16' },
      { file: 'chalk_green.png', name: 'Green Chalk', color: '#22c55e' },
      { file: 'chalk_cyan.png', name: 'Cyan Chalk', color: '#06b6d4' },
      { file: 'chalk_light_blue.png', name: 'Light Blue Chalk', color: '#38bdf8' },
      { file: 'chalk_blue.png', name: 'Blue Chalk', color: '#3b82f6' },
      { file: 'chalk_purple.png', name: 'Purple Chalk', color: '#a855f7' },
      { file: 'chalk_magenta.png', name: 'Magenta Chalk', color: '#d946ef' },
      { file: 'chalk_pink.png', name: 'Pink Chalk', color: '#f472b6' },
    ],
  },
  {
    id: 'chalk_bricks',
    displayName: 'Chalk Bricks (All 16 Official)',
    targetFile: 'chalk_bricks_white.png',
    baseHint: 'Neutral grayscale chalk brick base — generates all 16 official colors',
    variants: [
      { file: 'chalk_bricks_white.png', name: 'White Chalk Bricks', color: '#f8fafc' },
      { file: 'chalk_bricks_light_gray.png', name: 'Light Gray Chalk Bricks', color: '#cbd5e1' },
      { file: 'chalk_bricks_gray.png', name: 'Gray Chalk Bricks', color: '#64748b' },
      { file: 'chalk_bricks_black.png', name: 'Black Chalk Bricks', color: '#1e293b' },
      { file: 'chalk_bricks_brown.png', name: 'Brown Chalk Bricks', color: '#78350f' },
      { file: 'chalk_bricks_red.png', name: 'Red Chalk Bricks', color: '#ef4444' },
      { file: 'chalk_bricks_orange.png', name: 'Orange Chalk Bricks', color: '#f97316' },
      { file: 'chalk_bricks_yellow.png', name: 'Yellow Chalk Bricks', color: '#facc15' },
      { file: 'chalk_bricks_lime.png', name: 'Lime Chalk Bricks', color: '#84cc16' },
      { file: 'chalk_bricks_green.png', name: 'Green Chalk Bricks', color: '#22c55e' },
      { file: 'chalk_bricks_cyan.png', name: 'Cyan Chalk Bricks', color: '#06b6d4' },
      { file: 'chalk_bricks_light_blue.png', name: 'Light Blue Chalk Bricks', color: '#38bdf8' },
      { file: 'chalk_bricks_blue.png', name: 'Blue Chalk Bricks', color: '#3b82f6' },
      { file: 'chalk_bricks_purple.png', name: 'Purple Chalk Bricks', color: '#a855f7' },
      { file: 'chalk_bricks_magenta.png', name: 'Magenta Chalk Bricks', color: '#d946ef' },
      { file: 'chalk_bricks_pink.png', name: 'Pink Chalk Bricks', color: '#f472b6' },
    ],
  },
  {
    id: 'neon',
    displayName: 'Neon Solids (16 Colors)',
    targetFile: 'neon_white.png',
    baseHint: 'Neutral grayscale glow frame base — generates all 16 official neon blocks',
    variants: [
      { file: 'neon_white.png', name: 'Neon White', color: '#f8fafc' },
      { file: 'neon_black.png', name: 'Neon Black', color: '#1e293b' },
      { file: 'neon_blue.png', name: 'Neon Blue', color: '#38bdf8' },
      { file: 'neon_brown.png', name: 'Neon Brown', color: '#b45309' },
      { file: 'neon_cyan.png', name: 'Neon Cyan', color: '#06b6d4' },
      { file: 'neon_gray.png', name: 'Neon Gray', color: '#64748b' },
      { file: 'neon_green.png', name: 'Neon Green', color: '#22c55e' },
      { file: 'neon_light_blue.png', name: 'Neon Light Blue', color: '#7dd3fc' },
      { file: 'neon_light_gray.png', name: 'Neon Light Gray', color: '#cbd5e1' },
      { file: 'neon_lime.png', name: 'Neon Lime', color: '#a3e635' },
      { file: 'neon_magenta.png', name: 'Neon Magenta', color: '#f0abfc' },
      { file: 'neon_orange.png', name: 'Neon Orange', color: '#fb923c' },
      { file: 'neon_pink.png', name: 'Neon Pink', color: '#f472b6' },
      { file: 'neon_purple.png', name: 'Neon Purple', color: '#c084fc' },
      { file: 'neon_red.png', name: 'Neon Red', color: '#f87171' },
      { file: 'neon_yellow.png', name: 'Neon Yellow', color: '#fde047' },
    ],
  },
  {
    id: 'stone',
    displayName: 'Raw Stone',
    targetFile: 'stone.png',
    baseHint: 'Neutral grayscale stone grain base — generates all 4 raw stone blocks',
    variants: [
      { file: 'stone.png', name: 'Stone', color: '#9ca3af' },
      { file: 'stone_andesite.png', name: 'Raw Andesite', color: '#78716c' },
      { file: 'stone_diorite.png', name: 'Raw Diorite', color: '#e2e8f0' },
      { file: 'stone_granite.png', name: 'Raw Granite', color: '#b45309' },
    ],
  },
  {
    id: 'smooth_stone',
    displayName: 'Smooth / Polished Stone',
    targetFile: 'smooth_stone.png',
    baseHint: 'Neutral grayscale smooth stone base — generates all 4 polished stones',
    variants: [
      { file: 'smooth_stone.png', name: 'Smooth Stone', color: '#b8bec7' },
      { file: 'stone_andesite_smooth.png', name: 'Smooth Andesite', color: '#8a8580' },
      { file: 'stone_diorite_smooth.png', name: 'Smooth Diorite', color: '#f1f5f9' },
      { file: 'stone_granite_smooth.png', name: 'Smooth Granite', color: '#d97706' },
    ],
  },
  {
    id: 'stonebrick',
    displayName: 'Stone Bricks',
    targetFile: 'stonebrick.png',
    baseHint: 'Neutral grayscale brick base — generates all official stone & andesite bricks',
    variants: [
      { file: 'stonebrick.png', name: 'Stone Brick', color: '#9ca3af' },
      { file: 'andesite_brick.png', name: 'Andesite Brick', color: '#78716c' },
      { file: 'diorite_brick.png', name: 'Diorite Brick', color: '#e2e8f0' },
      { file: 'granite_brick.png', name: 'Granite Brick', color: '#b45309' },
      { file: 'stone_andesite_bricks.png', name: 'Stone Andesite Bricks', color: '#6b7280' },
      { file: 'stone_andesite_bricks_cracked.png', name: 'Cracked Andesite Bricks', color: '#57534e' },
      { file: 'stone_andesite_bricks_mossy.png', name: 'Mossy Andesite Bricks', color: '#4d7c0f' },
    ],
  },
  {
    id: 'engraved_stone',
    displayName: 'Engraved Stone',
    targetFile: 'engraved_andesite.png',
    baseHint: 'Neutral grayscale chiseled stone base — generates all 3 engraved stones',
    variants: [
      { file: 'engraved_andesite.png', name: 'Engraved Andesite', color: '#78716c' },
      { file: 'engraved_diorite.png', name: 'Engraved Diorite', color: '#cbd5e1' },
      { file: 'engraved_granite.png', name: 'Engraved Granite', color: '#92400e' },
    ],
  },
  {
    id: 'messy_stone',
    displayName: 'Messy Stone & Compressed Tiers',
    targetFile: 'messy_stone.png',
    baseHint: 'Neutral grayscale cobble base — generates messy, andesite messy & all 6 compressed tiers',
    variants: [
      { file: 'messy_stone.png', name: 'Messy Stone', color: '#9ca3af' },
      { file: 'messy_stone_andesite.png', name: 'Messy Stone Andesite', color: '#78716c' },
      { file: 'compressed_messy_stone.png', name: 'Compressed Messy Stone', color: '#64748b' },
      { file: 'extra_compressed_messy_stone.png', name: 'Extra Compressed', color: '#475569' },
      { file: 'super_compressed_messy_stone.png', name: 'Super Compressed', color: '#334155' },
      { file: 'hyper_compressed_messy_stone.png', name: 'Hyper Compressed', color: '#1e293b' },
      { file: 'ultra_compressed_messy_stone.png', name: 'Ultra Compressed', color: '#0f172a' },
      { file: 'mega_compressed_messy_stone.png', name: 'Mega Compressed', color: '#090d16' },
    ],
  },
  {
    id: 'ores',
    displayName: 'Ores (Stone Preserved · Veins Tinted)',
    targetFile: 'coal_ore.png',
    baseHint: 'Base ore stone — keeps stone gray while recoloring only the ore crystals',
    tintMode: 'ore-veins',
    variants: [
      { file: 'coal_ore.png', name: 'Coal Ore', color: '#1e293b' },
      { file: 'iron_ore.png', name: 'Iron Ore', color: '#d97706' },
      { file: 'gold_ore.png', name: 'Gold Ore', color: '#facc15' },
      { file: 'diamond_ore.png', name: 'Diamond Ore', color: '#06b6d4' },
      { file: 'moonstone_ore.png', name: 'Moonstone Ore', color: '#38bdf8' },
      { file: 'emerald_ore.png', name: 'Emerald Ore', color: '#22c55e' },
      { file: 'lapis_ore.png', name: 'Lapis Ore', color: '#2563eb' },
    ],
  },
  {
    id: 'mineral_blocks',
    displayName: 'Mineral Blocks',
    targetFile: 'iron_block.png',
    baseHint: 'Neutral grayscale metal block base — generates all 7 official mineral blocks',
    variants: [
      { file: 'iron_block.png', name: 'Iron Block', color: '#cbd5e1' },
      { file: 'coal_block.png', name: 'Coal Block', color: '#1e293b' },
      { file: 'gold_block.png', name: 'Gold Block', color: '#facc15' },
      { file: 'diamond_block.png', name: 'Diamond Block', color: '#06b6d4' },
      { file: 'moonstone_block.png', name: 'Moonstone Block', color: '#38bdf8' },
      { file: 'emerald_block.png', name: 'Emerald Block', color: '#22c55e' },
      { file: 'lapis_block.png', name: 'Lapis Block', color: '#2563eb' },
    ],
  },
  {
    id: 'grass',
    displayName: 'Grass Top',
    targetFile: 'grass_top.png',
    baseHint: 'Neutral grayscale grass top base — generates all 6 official grass tops',
    variants: [
      { file: 'grass_top.png', name: 'Grass Top', color: '#4ade80' },
      { file: 'grass_block.png', name: 'Grass Block Top', color: '#22c55e' },
      { file: 'pine_grass.png', name: 'Pine Grass', color: '#166534' },
      { file: 'pine_grass_block.png', name: 'Pine Grass Block', color: '#15803d' },
      { file: 'jungle_grass_block.png', name: 'Jungle Grass Block', color: '#16a34a' },
      { file: 'spectral_grass.png', name: 'Spectral Grass', color: '#06b6d4' },
    ],
  },
  {
    id: 'grass_side',
    displayName: 'Grass Side (Dirt Preserved · Grass Tinted)',
    targetFile: 'grass_block_side.png',
    baseHint: 'Base grass side — preserves brown dirt bottom while recoloring top grass fringe',
    tintMode: 'grass-side',
    variants: [
      { file: 'grass_block_side.png', name: 'Grass Block Side', color: '#22c55e' },
      { file: 'grass_side.png', name: 'Grass Side (Legacy)', color: '#22c55e' },
      { file: 'pine_grass_block_side.png', name: 'Pine Grass Side', color: '#15803d' },
      { file: 'jungle_grass_block_side.png', name: 'Jungle Grass Side', color: '#16a34a' },
    ],
  },
  {
    id: 'sand',
    displayName: 'Sand',
    targetFile: 'sand.png',
    baseHint: 'Neutral grayscale sand base — generates Sand & Red Sand',
    variants: [
      { file: 'sand.png', name: 'Sand', color: '#e8d5a3' },
      { file: 'red_sand.png', name: 'Red Sand', color: '#c2410c' },
    ],
  },
  {
    id: 'sandstone',
    displayName: 'Sandstone (Layered Side)',
    targetFile: 'sandstone_normal.png',
    baseHint: 'Neutral grayscale layered sandstone base — official names sandstone_normal & red_sandstone',
    variants: [
      { file: 'sandstone_normal.png', name: 'Sandstone Normal', color: '#e2b86e' },
      { file: 'red_sandstone.png', name: 'Red Sandstone', color: '#ea580c' },
    ],
  },
  {
    id: 'sandstone_brick',
    displayName: 'Sandstone Bricks',
    targetFile: 'sandstone_brick.png',
    baseHint: 'Neutral grayscale sandstone brick base — generates both official colors',
    variants: [
      { file: 'sandstone_brick.png', name: 'Sandstone Brick', color: '#e2b86e' },
      { file: 'red_sandstone_brick.png', name: 'Red Sandstone Brick', color: '#c2410c' },
    ],
  },
  {
    id: 'sandstone_top',
    displayName: 'Sandstone Top & Cut',
    targetFile: 'sandstone_top.png',
    baseHint: 'Neutral grayscale cut/top sandstone base — generates all 4 official variants',
    variants: [
      { file: 'sandstone_top.png', name: 'Sandstone Top', color: '#e8d5a3' },
      { file: 'cut_sandstone.png', name: 'Cut Sandstone', color: '#e2b86e' },
      { file: 'red_sandstone_top.png', name: 'Red Sandstone Top', color: '#fb923c' },
      { file: 'cut_red_sandstone.png', name: 'Cut Red Sandstone', color: '#ea580c' },
    ],
  },
  {
    id: 'snow',
    displayName: 'Snow Blocks',
    targetFile: 'snow.png',
    baseHint: 'Neutral grayscale snow base — generates Snow & Packed Snow',
    variants: [
      { file: 'snow.png', name: 'Snow', color: '#f8fafc' },
      { file: 'packed_snow.png', name: 'Packed Snow', color: '#dbeafe' },
    ],
  },
];

// Official standalone unique & multi-face Bloxd.io blocks (verified from Bloxdy/texture-packs)
export const STANDALONE_BLOCKS: StandaloneBlock[] = [
  // Workstations & Furnaces
  { name: 'Crafting Table Top', file: 'crafting_table_top.png', category: 'workstations' },
  { name: 'Crafting Table Side', file: 'crafting_table_side.png', category: 'workstations' },
  { name: 'Furnace Front', file: 'furnace_front.png', category: 'workstations' },
  { name: 'Furnace Side', file: 'furnace_side.png', category: 'workstations' },
  { name: 'Furnace Top', file: 'furnace_top.png', category: 'workstations' },
  { name: 'Salvaging Table', file: 'salvaging_table.png', category: 'workstations' },
  { name: 'Potion Table', file: 'potion_table.png', category: 'workstations' },
  { name: 'Bookshelf', file: 'bookshelf.png', category: 'workstations' },
  { name: 'Empty Bookshelf', file: 'bookshelf_empty.png', category: 'workstations' },
  { name: 'Crate', file: 'crate.png', category: 'workstations' },

  // Chests (Official multi-face files)
  { name: 'Wooden Chest Front', file: 'chest_front.png', category: 'chests' },
  { name: 'Wooden Chest Side', file: 'chest_side.png', category: 'chests' },
  { name: 'Wooden Chest Top', file: 'chest_top.png', category: 'chests' },
  { name: 'Wooden Chest Top 1', file: 'chest_top_1.png', category: 'chests' },
  { name: 'Wooden Chest Top 2', file: 'chest_top_2.png', category: 'chests' },
  { name: 'Wooden Chest Back', file: 'chest_back.png', category: 'chests' },
  { name: 'Iron Chest Front', file: 'iron_chest_front.png', category: 'chests' },
  { name: 'Iron Chest Side', file: 'iron_chest_side.png', category: 'chests' },
  { name: 'Iron Chest Top 1', file: 'iron_chest_top_1.png', category: 'chests' },
  { name: 'Iron Chest Top 2', file: 'iron_chest_top_2.png', category: 'chests' },
  { name: 'Iron Chest Bottom', file: 'iron_chest_bottom.png', category: 'chests' },
  { name: 'Iron Chest Back', file: 'iron_chest_back.png', category: 'chests' },
  { name: 'Moonstone Chest Front', file: 'moonstone_chest_front.png', category: 'chests' },
  { name: 'Moonstone Chest Side', file: 'moonstone_chest_side.png', category: 'chests' },
  { name: 'Moonstone Chest Top', file: 'moonstone_chest_top.png', category: 'chests' },
  { name: 'Moonstone Chest Top 1', file: 'moonstone_chest_top_1.png', category: 'chests' },
  { name: 'Moonstone Chest Top 2', file: 'moonstone_chest_top_2.png', category: 'chests' },
  { name: 'Moonstone Chest Bottom', file: 'moonstone_chest_bottom.png', category: 'chests' },
  { name: 'Moonstone Chest Back', file: 'moonstone_chest_back.png', category: 'chests' },

  // Utility & Protectors
  { name: 'Protector', file: 'protector.png', category: 'utility' },
  { name: 'Protector Tribe', file: 'protector_tribe.png', category: 'utility' },
  { name: 'Protector Faction', file: 'protector_faction.png', category: 'utility' },
  { name: 'Moonstone Explosive Side', file: 'moonstone_explosive_side.png', category: 'utility' },
  { name: 'Moonstone Explosive Top', file: 'moonstone_explosive_top.png', category: 'utility' },
  { name: 'Glowstone', file: 'glowstone.png', category: 'utility' },
  { name: 'Sea Lantern', file: 'sea_lantern.png', category: 'utility' },
  { name: 'Redstone Lamp Off', file: 'redstone_lamp_off.png', category: 'utility' },
  { name: 'Redstone Lamp On', file: 'redstone_lamp_on.png', category: 'utility' },
  { name: 'Sponge', file: 'sponge.png', category: 'utility' },

  // Nature, Soil & Crops (Fruity & Cone Leaves moved into Leaves base family!)
  { name: 'Dirt', file: 'dirt.png', category: 'nature' },
  { name: 'Coarse Dirt', file: 'coarse_dirt.png', category: 'nature' },
  { name: 'Rocky Dirt', file: 'rocky_dirt.png', category: 'nature' },
  { name: 'Farmland', file: 'farmland.png', category: 'nature' },
  { name: 'Fertilised Soil', file: 'fertilised_soil.png', category: 'nature' },
  { name: 'Podzol Top', file: 'podzol_top.png', category: 'nature' },
  { name: 'Bread Block Top', file: 'bread_block_top.png', category: 'nature' },
  { name: 'Bread Block Side', file: 'bread_block_side.png', category: 'nature' },
  { name: 'Bread Block Front', file: 'bread_block_front.png', category: 'nature' },
  { name: 'Bread Block Back', file: 'bread_block_back.png', category: 'nature' },
  { name: 'Bread Block Bottom', file: 'bread_block_bottom.png', category: 'nature' },
  { name: 'Potato Block', file: 'potato_block.png', category: 'nature' },
  { name: 'Fat Cactus Side', file: 'cactus_side.png', category: 'nature' },
  { name: 'Fat Cactus Top', file: 'cactus_top.png', category: 'nature' },
  { name: 'Dry Fat Cactus', file: 'cactus_dry.png', category: 'nature' },
  { name: 'Hay Block Side', file: 'hay_block_side.png', category: 'nature' },
  { name: 'Hay Block Top', file: 'hay_block_top.png', category: 'nature' },
  { name: 'Pine Cone Block Side', file: 'pine_cone_block_side.png', category: 'nature' },
  { name: 'Pine Cone Block Top', file: 'pine_cone_block_top.png', category: 'nature' },
  { name: 'Pine Cone Block Bottom', file: 'pine_cone_block_bottom.png', category: 'nature' },
  { name: 'Watermelon Side', file: 'watermelon_side.png', category: 'nature' },
  { name: 'Watermelon Top', file: 'watermelon_top.png', category: 'nature' },
  { name: 'Melon Side', file: 'melon_side.png', category: 'nature' },
  { name: 'Melon Top', file: 'melon_top.png', category: 'nature' },
  { name: 'Iron Watermelon Side', file: 'iron_watermelon_side.png', category: 'nature' },
  { name: 'Iron Watermelon Top', file: 'iron_watermelon_top.png', category: 'nature' },
  { name: 'Pumpkin Side', file: 'pumpkin_side.png', category: 'nature' },
  { name: 'Pumpkin Top', file: 'pumpkin_top.png', category: 'nature' },
  { name: 'Carved Pumpkin', file: 'carved_pumpkin.png', category: 'nature' },
  { name: "Jack O'Lantern", file: 'pumpkin_face_on.png', category: 'nature' },
  { name: 'Fat Brown Mushroom', file: 'fatBrownMushroom.png', category: 'nature' },
  { name: 'Fat Red Mushroom', file: 'fatRedMushroom.png', category: 'nature' },
  { name: 'Brown Mushroom Block', file: 'brown_mushroom_block.png', category: 'nature' },
  { name: 'Red Mushroom Block', file: 'red_mushroom_block.png', category: 'nature' },
  { name: 'Mushroom Stem', file: 'mushroom_stem.png', category: 'nature' },
  { name: 'Bone Block Side', file: 'bone_block_side.png', category: 'nature' },
  { name: 'Bone Block Top', file: 'bone_block_top.png', category: 'nature' },
  { name: 'Leather Block Side', file: 'leather_block_side.png', category: 'nature' },
  { name: 'Leather Block Top', file: 'leather_block_top.png', category: 'nature' },

  // Building, Carved, Mossy, Ice & Dimension Blocks
  { name: 'Mossy Stone Bricks', file: 'stonebrick_mossy.png', category: 'building' },
  { name: 'Cracked Stone Bricks', file: 'stonebrick_cracked.png', category: 'building' },
  { name: 'Carved Stone Bricks', file: 'stonebrick_carved.png', category: 'building' },
  { name: 'Carved Messy Stone', file: 'carved_messy_stone.png', category: 'building' },
  { name: 'Snowy Messy Stone Top', file: 'snowy_messy_stone.png', category: 'building' },
  { name: 'Snowy Messy Stone Side', file: 'snowy_messy_stone_side.png', category: 'building' },
  { name: 'Mossy Cobblestone', file: 'cobblestone_mossy.png', category: 'building' },
  { name: 'Chiseled Sandstone', file: 'chiseled_sandstone.png', category: 'building' },
  { name: 'Chiseled Red Sandstone', file: 'chiseled_red_sandstone.png', category: 'building' },
  { name: 'Ice', file: 'ice.png', category: 'building' },
  { name: 'Ice Brick', file: 'ice_brick.png', category: 'building' },
  { name: 'Brick (Red)', file: 'brick.png', category: 'building' },
  { name: 'Obsidian', file: 'obsidian.png', category: 'building' },
  { name: 'Magma', file: 'magma.png', category: 'building' },
  { name: 'Bedrock', file: 'bedrock.png', category: 'building' },
  { name: 'Netherrack', file: 'netherrack.png', category: 'building' },
  { name: 'Nether Brick', file: 'nether_brick.png', category: 'building' },
  { name: 'End Stone', file: 'end_stone.png', category: 'building' },
  { name: 'Gravel', file: 'gravel.png', category: 'building' },
  { name: 'Green Stone', file: 'green_stone.png', category: 'building' },
  { name: 'Green Bricks', file: 'green_bricks.png', category: 'building' },
  { name: 'Dark Green Bricks', file: 'dark_green_bricks.png', category: 'building' },
];

export type LoadedTextureSource = HTMLCanvasElement | HTMLImageElement;

// --- High-speed cached pixel & tint engine (eliminates UI lag) ---
interface CachedSourcePixels {
  id: number;
  w: number;
  h: number;
  rgba: Uint8ClampedArray;
  medianLum: number;
  peakLum: number;
  minLum: number;
  rawDataUrl?: string;
  grayDataUrl?: string;
}

let nextSourceId = 1;
const sourcePixelCache = new WeakMap<LoadedTextureSource, CachedSourcePixels>();
const tintDataUrlCache = new Map<string, string>();
const MAX_TINT_CACHE = 900;

let sharedScratchCanvas: HTMLCanvasElement | null = null;
let sharedScratchCtx: CanvasRenderingContext2D | null = null;

function getScratchCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (!sharedScratchCanvas) {
    sharedScratchCanvas = document.createElement('canvas');
    sharedScratchCtx = sharedScratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!sharedScratchCtx) return null;
  if (sharedScratchCanvas.width !== w) sharedScratchCanvas.width = w;
  if (sharedScratchCanvas.height !== h) sharedScratchCanvas.height = h;
  return { canvas: sharedScratchCanvas, ctx: sharedScratchCtx };
}

function getSourcePixels(src: LoadedTextureSource): CachedSourcePixels | null {
  const existing = sourcePixelCache.get(src);
  if (existing) return existing;

  const w = src instanceof HTMLImageElement ? src.naturalWidth || src.width : src.width;
  const h = src instanceof HTMLImageElement ? src.naturalHeight || src.height : src.height;
  if (!w || !h) return null;

  const scratch = getScratchCanvas(w, h);
  if (!scratch) return null;

  scratch.ctx.clearRect(0, 0, w, h);
  scratch.ctx.drawImage(src, 0, 0);
  const imgData = scratch.ctx.getImageData(0, 0, w, h);
  const rgba = new Uint8ClampedArray(imgData.data);

  const lums: number[] = [];
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    lums.push((rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8);
  }
  lums.sort((a, b) => a - b);
  const minLum = lums.length ? lums[Math.floor(lums.length * 0.08)] : 60;
  const medianLum = lums.length ? lums[Math.floor(lums.length * 0.5)] : 128;
  const peakLum = lums.length ? Math.max(120, lums[Math.floor(lums.length * 0.92)]) : 210;

  const cached: CachedSourcePixels = {
    id: nextSourceId++,
    w,
    h,
    rgba,
    medianLum,
    peakLum,
    minLum,
  };
  sourcePixelCache.set(src, cached);
  return cached;
}

function parseHexRgb(hexColor: string): [number, number, number] {
  const cleanHex = hexColor.trim().startsWith('#') ? hexColor.trim() : `#${hexColor.trim()}`;
  const full =
    cleanHex.length === 4
      ? `#${cleanHex[1]}${cleanHex[1]}${cleanHex[2]}${cleanHex[2]}${cleanHex[3]}${cleanHex[3]}`
      : cleanHex;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return [
    Number.isFinite(r) ? r : 255,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 255,
  ];
}

export function isGrayscalePixel(r: number, g: number, b: number): boolean {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;
  const sat = maxC === 0 ? 0 : chroma / maxC;
  return chroma <= 26 || (chroma <= 40 && sat <= 0.2);
}

function setLruTint(key: string, value: string) {
  if (tintDataUrlCache.size >= MAX_TINT_CACHE) {
    const oldest = tintDataUrlCache.keys().next().value;
    if (oldest) tintDataUrlCache.delete(oldest);
  }
  tintDataUrlCache.set(key, value);
}

export function grayscaleBaseToDataUrl(src: LoadedTextureSource): string {
  const cached = getSourcePixels(src);
  if (!cached) return '';
  if (cached.grayDataUrl) return cached.grayDataUrl;

  const scratch = getScratchCanvas(cached.w, cached.h);
  if (!scratch) return '';

  const out = new ImageData(new Uint8ClampedArray(cached.rgba), cached.w, cached.h);
  const data = out.data;
  const span = Math.max(40, cached.peakLum - cached.minLum);

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const rawLum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    // Normalize into clean neutral grayscale (preserving contrast & highlights)
    const norm = Math.max(0.2, Math.min(1.0, (rawLum - cached.minLum) / span * 0.72 + 0.28));
    const gray = Math.min(250, Math.round(norm * 245));
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }

  scratch.ctx.putImageData(out, 0, 0);
  const url = scratch.canvas.toDataURL('image/png');
  cached.grayDataUrl = url;
  return url;
}

export function vibrantTintToDataUrl(
  baseImg: LoadedTextureSource,
  hexColor: string,
  isGlass = false,
  tintMode: TintMode = 'full',
  grayOnly = false,
  autoGrayscale = true
): string {
  const cached = getSourcePixels(baseImg);
  if (!cached) return '';

  const normHex = hexColor.trim().toLowerCase();
  const cacheKey = `${cached.id}|${normHex}|${isGlass ? 1 : 0}|${tintMode}|${grayOnly ? 1 : 0}|${autoGrayscale ? 1 : 0}`;
  const hit = tintDataUrlCache.get(cacheKey);
  if (hit) return hit;

  const scratch = getScratchCanvas(cached.w, cached.h);
  if (!scratch) return '';

  const { w, h, rgba, medianLum, peakLum, minLum } = cached;
  const out = new ImageData(new Uint8ClampedArray(rgba), w, h);
  const data = out.data;
  const [rT, gT, bT] = parseHexRgb(normHex);
  const lumSpan = Math.max(45, peakLum - minLum);

  const applyTint = (idx: number, lum: number, minScale = 0.22) => {
    // When autoGrayscale is ON, normalize contrast so even dark colored bases (like dark oak/green leaves)
    // recolor cleanly and brightly to the user's exact picked color.
    const shade = autoGrayscale
      ? Math.max(minScale, Math.min(1.06, ((lum - minLum) / lumSpan) * (1.0 - minScale) + minScale))
      : Math.max(minScale, Math.min(1.12, lum / peakLum));
    data[idx] = Math.min(255, Math.round(rT * shade));
    data[idx + 1] = Math.min(255, Math.round(gT * shade));
    data[idx + 2] = Math.min(255, Math.round(bT * shade));
  };

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;

    const pIdx = i >> 2;
    const px = pIdx % w;
    const py = Math.floor(pIdx / w);
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = (r * 77 + g * 150 + b * 29) >> 8;
    const isGray = isGrayscalePixel(r, g, b);

    if (tintMode === 'barrel-top') {
      const rimThickness = Math.max(1, Math.floor(Math.min(w, h) / 10));
      const isOuterBorder =
        px < rimThickness ||
        py < rimThickness ||
        px >= w - rimThickness ||
        py >= h - rimThickness;
      const isWarmWood = r > b + 14 && g >= b && lum < 175;
      if (
        isOuterBorder ||
        (grayOnly && !isGray) ||
        (isWarmWood &&
          (px <= rimThickness ||
            py <= rimThickness ||
            px >= w - 1 - rimThickness ||
            py >= h - 1 - rimThickness))
      ) {
        continue;
      }
      applyTint(i, lum, 0.42);
      continue;
    }

    if (tintMode === 'grass-side') {
      const isWarmDirt = r > b + 12 && r >= g - 3;
      if ((grayOnly && !isGray) || (isWarmDirt && py >= Math.max(1, Math.floor(h * 0.12)))) {
        continue;
      }
      applyTint(i, lum, 0.36);
      continue;
    }

    if (tintMode === 'ore-veins') {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const isOreCrystal = sat > 22 || Math.abs(lum - medianLum) > 26;
      if (!isOreCrystal) {
        continue;
      }
      const veinLum =
        lum < medianLum - 26 ? Math.min(245, 165 + (medianLum - lum)) : Math.max(165, lum);
      const shade = Math.max(0.65, Math.min(1.08, veinLum / 215));
      data[i] = Math.min(255, Math.round(rT * shade));
      data[i + 1] = Math.min(255, Math.round(gT * shade));
      data[i + 2] = Math.min(255, Math.round(bT * shade));
      continue;
    }

    if (grayOnly && !autoGrayscale && !isGray) {
      continue;
    }
    if (grayOnly && autoGrayscale && !isGray && tintMode === 'full') {
      // Even when user explicitly enables grayOnly, preserve intentionally colored pixels
      continue;
    }

    applyTint(i, lum, isGlass ? 0.45 : 0.22);
    if (isGlass) {
      data[i + 3] = a;
    }
  }

  scratch.ctx.putImageData(out, 0, 0);
  const url = scratch.canvas.toDataURL('image/png');
  setLruTint(cacheKey, url);
  return url;
}

export function sourceToDataUrl(src: LoadedTextureSource): string {
  const cached = getSourcePixels(src);
  if (cached?.rawDataUrl) return cached.rawDataUrl;
  let url = '';
  if (src instanceof HTMLCanvasElement) {
    url = src.toDataURL('image/png');
  } else {
    const w = src.naturalWidth || src.width;
    const h = src.naturalHeight || src.height;
    const scratch = getScratchCanvas(w, h);
    if (!scratch) return '';
    scratch.ctx.clearRect(0, 0, w, h);
    scratch.ctx.drawImage(src, 0, 0);
    url = scratch.canvas.toDataURL('image/png');
  }
  if (cached) cached.rawDataUrl = url;
  return url;
}

function makeCanvas(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx);
  return c;
}

/**
 * Generates pure neutral grayscale ("ধূসর") 16x16 starter pixel-art bases
 * plus essential multi-face standalone blocks so every color picker works vibrantly right away.
 */
export function createStarterDemoPackInputs(): {
  barrelImages: { side: HTMLCanvasElement; top: HTMLCanvasElement; bottom: HTMLCanvasElement };
  baseImages: Record<string, HTMLCanvasElement>;
  standaloneImages: Record<string, HTMLCanvasElement>;
} {
  const fillNoise = (
    ctx: CanvasRenderingContext2D,
    palette: string[],
    patternFn?: (x: number, y: number) => string | null
  ) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const custom = patternFn?.(x, y);
        if (custom === 'TRANSPARENT') continue;
        const idx = (x * 7 + y * 13 + x * y) % palette.length;
        ctx.fillStyle = custom || palette[idx];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  };

  const planks = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d4d4d8', '#e4e4e7', '#cbd5e1', '#f4f4f5'], (x, y) => {
      if (y % 4 === 0) return '#71717a';
      if (
        (y < 4 && x === 7) ||
        (y >= 4 && y < 8 && x === 13) ||
        (y >= 8 && y < 12 && x === 3) ||
        (y >= 12 && x === 10)
      ) {
        return '#8c8c96';
      }
      return null;
    })
  );

  const logs = makeCanvas((ctx) =>
    fillNoise(ctx, ['#a3a3a3', '#d4d4d4', '#858585'], (x, y) => {
      if (x % 3 === 0 && (x + y) % 5 !== 0) return '#5c5c5c';
      if (x === 5 || x === 11) return '#e5e5e5';
      return null;
    })
  );

  const strippedLogs = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e5e5e5', '#f5f5f5', '#d4d4d4'], (x, y) =>
      x % 4 === 0 && y % 2 === 0 ? '#a3a3a3' : null
    )
  );

  const leaves = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e5e5e5', '#d4d4d4', '#b0b0b0'], (x, y) =>
      (x * 3 + y * 5) % 7 === 0 ? 'TRANSPARENT' : null
    )
  );

  const wool = makeCanvas((ctx) =>
    fillNoise(ctx, ['#fafafa', '#e5e5e5', '#f5f5f5', '#d4d4d4'])
  );

  const concrete = makeCanvas((ctx) =>
    fillNoise(ctx, ['#f1f5f9', '#e2e8f0', '#edf2f7'])
  );

  const glass = makeCanvas((ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const border = x === 0 || y === 0 || x === 15 || y === 15;
        const shine = (x === 3 && y === 3) || (x === 4 && y === 2) || (x === 12 && y === 12);
        if (border) {
          ctx.fillStyle = 'rgba(248,250,252,0.92)';
          ctx.fillRect(x, y, 1, 1);
        } else if (shine) {
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.fillRect(x, y, 1, 1);
        } else {
          ctx.fillStyle = 'rgba(241,245,249,0.18)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });

  const patternedGlass = makeCanvas((ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const frame =
          x === 0 || y === 0 || x === 15 || y === 15 || Math.abs(x - y) === 0 || x + y === 15;
        ctx.fillStyle = frame ? 'rgba(248,250,252,0.88)' : 'rgba(226,232,240,0.22)';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const clay = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e2e8f0', '#cbd5e1', '#d8dee9'])
  );

  const glazed = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e2e8f0', '#f8fafc'], (x, y) => ((x + y) % 4 === 0 ? '#94a3b8' : null))
  );

  const chalk = makeCanvas((ctx) =>
    fillNoise(ctx, ['#f8fafc', '#f1f5f9', '#e2e8f0'])
  );

  const chalkBricks = makeCanvas((ctx) =>
    fillNoise(ctx, ['#f8fafc', '#f1f5f9', '#e2e8f0'], (x, y) => {
      if (y % 4 === 0) return '#94a3b8';
      if (
        (Math.floor(y / 4) % 2 === 0 && x % 8 === 0) ||
        (Math.floor(y / 4) % 2 === 1 && (x + 4) % 8 === 0)
      ) {
        return '#94a3b8';
      }
      return null;
    })
  );

  const neon = makeCanvas((ctx) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 2, 12, 12);
  });

  const stone = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d4d4d4', '#a3a3a3', '#e5e5e5', '#bfbfbf'])
  );

  const smoothStone = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d4d4d4', '#dfdfdf', '#bfbfbf'], (x, y) =>
      x === 0 || y === 0 || x === 15 || y === 15 ? '#7a7a7a' : null
    )
  );

  const stonebrick = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d4d4d4', '#e5e5e5', '#bfbfbf'], (x, y) => {
      if (y === 0 || y === 8) return '#666666';
      if ((y < 8 && x === 8) || (y >= 8 && x === 0)) return '#666666';
      return null;
    })
  );

  const engravedStone = makeCanvas((ctx) =>
    fillNoise(ctx, ['#bfbfbf', '#d4d4d4', '#a3a3a3'], (x, y) => {
      const outer = x === 1 || y === 1 || x === 14 || y === 14;
      const inner =
        ((x === 4 || x === 11) && y >= 4 && y <= 11) ||
        ((y === 4 || y === 11) && x >= 4 && x <= 11);
      return outer || inner ? '#525252' : null;
    })
  );

  const messyStone = makeCanvas((ctx) =>
    fillNoise(ctx, ['#a3a3a3', '#d4d4d4', '#858585', '#e5e5e5'], (x, y) =>
      (x + y * 2) % 6 === 0 ? '#5c5c5c' : null
    )
  );

  const ores = makeCanvas((ctx) =>
    fillNoise(ctx, ['#7b838e', '#69717c', '#8c94a0'], (x, y) => {
      const oreSpots =
        (x >= 3 && x <= 5 && y >= 3 && y <= 4) ||
        (x >= 10 && x <= 12 && y >= 5 && y <= 7) ||
        (x >= 5 && x <= 7 && y >= 10 && y <= 12);
      return oreSpots ? '#f8fafc' : null;
    })
  );

  const mineral = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e2e8f0', '#f8fafc'], (x, y) =>
      x === 0 || y === 0 ? '#ffffff' : x === 15 || y === 15 ? '#94a3b8' : null
    )
  );

  const dirt = makeCanvas((ctx) =>
    fillNoise(ctx, ['#8d5524', '#75441b', '#9c6230', '#633714'])
  );

  const coarseDirt = makeCanvas((ctx) =>
    fillNoise(ctx, ['#824f23', '#6e401a', '#965d2e'], (x, y) => {
      if (
        (x === 3 && y === 4) ||
        (x === 11 && y === 3) ||
        (x === 6 && y === 11) ||
        (x === 13 && y === 13)
      ) {
        return '#94a3b8';
      }
      if ((x === 4 && y === 4) || (x === 7 && y === 11)) return '#64748b';
      return null;
    })
  );

  const rockyDirt = makeCanvas((ctx) =>
    fillNoise(ctx, ['#854f22', '#6e401a', '#94a3b8'], (x, y) =>
      (x * 3 + y * 5) % 9 === 0 ? '#64748b' : null
    )
  );

  const farmland = makeCanvas((ctx) =>
    fillNoise(ctx, ['#5c3416', '#4a2810', '#6e401d'], (_x, y) =>
      y % 4 === 1 || y % 4 === 2 ? '#361b08' : null
    )
  );

  const fertilisedSoil = makeCanvas((ctx) =>
    fillNoise(ctx, ['#3f2614', '#2e1b0d', '#4d301b'], (x, y) =>
      (x + y * 3) % 7 === 0 ? '#84cc16' : null
    )
  );

  const podzolTop = makeCanvas((ctx) =>
    fillNoise(ctx, ['#7c3f14', '#9a4f1b', '#5e2f0e'], (x, y) =>
      (x * 3 + y * 5) % 6 === 0 ? '#b45309' : null
    )
  );

  const grassTop = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d4d4d4', '#e5e5e5', '#b5b5b5', '#f5f5f5'])
  );

  const grassSide = makeCanvas((ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const overhang = x % 3 === 0 ? 4 : x % 2 === 0 ? 3 : 5;
        if (y < overhang) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#e5e5e5' : '#d4d4d4';
        } else {
          ctx.fillStyle = (x * 5 + y * 7) % 3 === 0 ? '#78350f' : '#92400e';
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const sand = makeCanvas((ctx) => fillNoise(ctx, ['#f1f5f9', '#e2e8f0', '#cbd5e1']));

  const sandstone = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e2e8f0', '#cbd5e1', '#f1f5f9'], (_x, y) =>
      y === 2 || y === 6 || y === 11 ? '#94a3b8' : null
    )
  );

  const sandstoneBrick = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e2e8f0', '#cbd5e1', '#f1f5f9'], (x, y) => {
      if (y === 0 || y === 8) return '#94a3b8';
      if ((y < 8 && x === 8) || (y >= 8 && x === 0)) return '#94a3b8';
      return null;
    })
  );

  const sandstoneTop = makeCanvas((ctx) =>
    fillNoise(ctx, ['#f1f5f9', '#e2e8f0'], (x, y) =>
      x === 0 || y === 0 || x === 15 || y === 15 ? '#cbd5e1' : null
    )
  );

  const snow = makeCanvas((ctx) => fillNoise(ctx, ['#ffffff', '#f8fafc', '#e2e8f0']));

  const barrelSide = makeCanvas((ctx) =>
    fillNoise(ctx, ['#9a602e', '#854d0e', '#a16207'], (x, y) => {
      if (y === 3 || y === 12) return '#475569';
      if (x % 4 === 0) return '#5c3416';
      return null;
    })
  );

  const barrelTop = makeCanvas((ctx) =>
    fillNoise(ctx, ['#e2e8f0', '#f8fafc', '#cbd5e1'], (x, y) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return '#6b4220';
      if (x >= 3 && x <= 12 && y >= 3 && y <= 12 && (x + y) % 3 === 0) return '#ffffff';
      return null;
    })
  );

  const barrelBottom = makeCanvas((ctx) =>
    fillNoise(ctx, ['#854d0e', '#78350f', '#92400e'], (_x, y) =>
      y % 4 === 0 ? '#451a03' : null
    )
  );

  const breadTop = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d97706', '#f59e0b', '#b45309'], (x, y) =>
      (x === 4 || x === 10) && y >= 3 && y <= 12 ? '#fef3c7' : null
    )
  );

  const breadSide = makeCanvas((ctx) =>
    fillNoise(ctx, ['#d97706', '#b45309', '#92400e'], (_x, y) => (y < 4 ? '#f59e0b' : null))
  );

  const potatoBlock = makeCanvas((ctx) =>
    fillNoise(ctx, ['#a16207', '#ca8a04', '#854d0e'], (x, y) =>
      (x === 4 && y === 5) || (x === 10 && y === 9) ? '#713f12' : null
    )
  );

  const stonebrickMossy = makeCanvas((ctx) =>
    fillNoise(ctx, ['#cbd5e1', '#94a3b8', '#b8c4d0'], (x, y) => {
      if ((x + y * 2) % 7 === 0 || (x >= 3 && x <= 6 && y >= 7 && y <= 9)) return '#4d7c0f';
      if (y === 0 || y === 8) return '#64748b';
      if ((y < 8 && x === 8) || (y >= 8 && x === 0)) return '#64748b';
      return null;
    })
  );

  const stonebrickCracked = makeCanvas((ctx) =>
    fillNoise(ctx, ['#cbd5e1', '#94a3b8', '#b8c4d0'], (x, y) => {
      if ((x === y && x >= 3 && x <= 11) || (x === 7 && y >= 4 && y <= 9)) return '#334155';
      if (y === 0 || y === 8) return '#64748b';
      if ((y < 8 && x === 8) || (y >= 8 && x === 0)) return '#64748b';
      return null;
    })
  );

  const ice = makeCanvas((ctx) =>
    fillNoise(ctx, ['#bae6fd', '#7dd3fc', '#e0f2fe'], (x, y) =>
      x + y === 10 || x + y === 11 ? '#ffffff' : null
    )
  );

  const craftingTop = makeCanvas((ctx) => {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#451a03';
    for (let i = 5; i <= 10; i += 5) {
      ctx.fillRect(i, 1, 1, 14);
      ctx.fillRect(1, i, 14, 1);
    }
  });

  const craftingSide = makeCanvas((ctx) => {
    ctx.fillStyle = '#9a602e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5c3416';
    ctx.fillRect(0, 0, 16, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(3, 5, 3, 5);
    ctx.fillRect(10, 5, 2, 6);
  });

  const furnaceSide = makeCanvas((ctx) =>
    fillNoise(ctx, ['#64748b', '#475569', '#94a3b8'], (_x, y) =>
      y === 0 || y === 8 || y === 15 ? '#334155' : null
    )
  );

  const furnaceTop = makeCanvas((ctx) =>
    fillNoise(ctx, ['#64748b', '#94a3b8', '#475569'], (x, y) =>
      x === 0 || y === 0 || x === 15 || y === 15 ? '#334155' : null
    )
  );

  const furnaceFront = makeCanvas((ctx) => {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#334155';
    ctx.fillRect(2, 2, 12, 4);
    ctx.fillRect(3, 9, 10, 5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3, 3, 10, 2);
    ctx.fillRect(4, 10, 8, 4);
  });

  const brick = makeCanvas((ctx) =>
    fillNoise(ctx, ['#b91c1c', '#991b1b', '#dc2626'], (x, y) => {
      if (y % 4 === 0) return '#e2e8f0';
      if (
        (Math.floor(y / 4) % 2 === 0 && x % 8 === 0) ||
        (Math.floor(y / 4) % 2 === 1 && (x + 4) % 8 === 0)
      ) {
        return '#e2e8f0';
      }
      return null;
    })
  );

  return {
    barrelImages: {
      side: barrelSide,
      top: barrelTop,
      bottom: barrelBottom,
    },
    baseImages: {
      planks,
      logs,
      stripped_logs: strippedLogs,
      leaves,
      wool,
      concrete,
      glass,
      patterned_glass: patternedGlass,
      hardened_clay: clay,
      glazed_terracotta: glazed,
      chalk,
      chalk_bricks: chalkBricks,
      neon,
      stone,
      smooth_stone: smoothStone,
      stonebrick,
      engraved_stone: engravedStone,
      messy_stone: messyStone,
      ores,
      mineral_blocks: mineral,
      grass: grassTop,
      grass_side: grassSide,
      sand,
      sandstone,
      sandstone_brick: sandstoneBrick,
      sandstone_top: sandstoneTop,
      snow,
    },
    standaloneImages: {
      'dirt.png': dirt,
      'coarse_dirt.png': coarseDirt,
      'rocky_dirt.png': rockyDirt,
      'farmland.png': farmland,
      'fertilised_soil.png': fertilisedSoil,
      'podzol_top.png': podzolTop,
      'bread_block_top.png': breadTop,
      'bread_block_side.png': breadSide,
      'bread_block_front.png': breadSide,
      'bread_block_back.png': breadSide,
      'bread_block_bottom.png': breadSide,
      'potato_block.png': potatoBlock,
      'stonebrick_mossy.png': stonebrickMossy,
      'stonebrick_cracked.png': stonebrickCracked,
      'ice.png': ice,
      'crafting_table_top.png': craftingTop,
      'crafting_table_side.png': craftingSide,
      'furnace_front.png': furnaceFront,
      'furnace_side.png': furnaceSide,
      'furnace_top.png': furnaceTop,
      'brick.png': brick,
    },
  };
}

export interface GeneratePackOptions {
  fallbackZip: JSZip | null;
  barrelImages: {
    side?: LoadedTextureSource | null;
    top?: LoadedTextureSource | null;
    bottom?: LoadedTextureSource | null;
  };
  foodStates: Array<{ checked: boolean; color: string }>;
  keepBarrelBodyUntinted?: boolean;
  grayOnlyTint?: boolean;
  autoGrayscaleBase?: boolean;
  baseImages: Record<string, LoadedTextureSource | undefined>;
  baseColorOverrides?: Record<string, string | undefined>;
  variantStates: Record<string, Array<{ checked: boolean; color: string }>>;
  standaloneImages: Record<string, LoadedTextureSource | undefined>;
  autoCopyLogTopIfMissing?: boolean;
  onProgress?: (percent: number, label: string) => void;
}

export interface GeneratedTextureEntry {
  path: string;
  fileName: string;
  dataUrl?: string;
}

export interface GeneratePackResult {
  blob: Blob;
  totalFiles: number;
  generatedCount: number;
  fallbackPreservedCount: number;
  previewEntries: GeneratedTextureEntry[];
  textureMap: Record<string, string>;
}

// Only generate these textures during live 3D preview to keep color dragging instant (60 FPS)
const LIVE_3D_BASE_FILES: Record<string, string[]> = {
  planks: ['planks_maple.png', 'planks_pine.png', 'planks_cherry.png'],
  logs: ['log_maple.png'],
  leaves: ['leaves_maple.png', 'leaves_maple_fruity.png'],
  glass: ['glass.png'],
  stone: ['stone.png'],
  stonebrick: ['stonebrick.png'],
  ores: ['diamond_ore.png'],
  mineral_blocks: ['diamond_block.png'],
  grass: ['grass_top.png', 'pine_grass.png'],
  grass_side: ['grass_block_side.png', 'grass_side.png', 'pine_grass_block_side.png'],
  sand: ['sand.png'],
};

export function buildLivePreviewTextureMap(options: {
  barrelImages: GeneratePackOptions['barrelImages'];
  foodStates: GeneratePackOptions['foodStates'];
  keepBarrelBodyUntinted?: boolean;
  grayOnlyTint?: boolean;
  autoGrayscaleBase?: boolean;
  baseImages: GeneratePackOptions['baseImages'];
  baseColorOverrides?: Record<string, string | undefined>;
  variantStates: GeneratePackOptions['variantStates'];
  standaloneImages: GeneratePackOptions['standaloneImages'];
}): Record<string, string> {
  const map: Record<string, string> = {};
  const {
    barrelImages,
    foodStates,
    keepBarrelBodyUntinted = true,
    grayOnlyTint = false,
    autoGrayscaleBase = true,
    baseImages,
    baseColorOverrides = {},
    variantStates,
    standaloneImages,
  } = options;

  // Only Apple Barrel is shown in the 3D scene
  const bSide = barrelImages.side || null;
  const bTop = barrelImages.top || barrelImages.side || null;
  const bBottom = barrelImages.bottom || barrelImages.side || null;
  const appleIdx = FOOD_BARREL_ITEMS.findIndex((i) => i.prefix === 'apple_block');
  const appleSt = foodStates[appleIdx] || { checked: true, color: '#ef4444' };
  if (appleSt.checked) {
    if (bTop) {
      map['apple_block_top.png'] = vibrantTintToDataUrl(
        bTop,
        appleSt.color,
        false,
        keepBarrelBodyUntinted ? 'barrel-top' : 'full',
        grayOnlyTint,
        false
      );
    }
    if (bSide) {
      map['apple_block_side.png'] = keepBarrelBodyUntinted
        ? sourceToDataUrl(bSide)
        : vibrantTintToDataUrl(bSide, appleSt.color, false, 'full', grayOnlyTint, false);
    }
    if (bBottom) {
      map['apple_block_bottom.png'] = keepBarrelBodyUntinted
        ? sourceToDataUrl(bBottom)
        : vibrantTintToDataUrl(bBottom, appleSt.color, false, 'full', grayOnlyTint, false);
    }
  }

  for (const cfg of BASE_CONFIGS) {
    const wantedFiles = LIVE_3D_BASE_FILES[cfg.id];
    if (!wantedFiles) continue;
    const baseImg = baseImages[cfg.id];
    if (!baseImg) continue;
    const states = variantStates[cfg.id] || [];
    const overrideColor = baseColorOverrides[cfg.id];
    const isSpecialPreserve = cfg.tintMode === 'ore-veins' || cfg.tintMode === 'grass-side';

    cfg.variants.forEach((v, idx) => {
      if (!wantedFiles.includes(v.file)) return;
      const st = states[idx] || { checked: true, color: v.color };
      if (!st.checked) return;
      const colorToUse = overrideColor && idx === 0 ? overrideColor : st.color;
      map[v.file] = vibrantTintToDataUrl(
        baseImg,
        colorToUse,
        !!cfg.isGlass,
        cfg.tintMode || 'full',
        grayOnlyTint,
        autoGrayscaleBase && !isSpecialPreserve
      );
    });
  }

  // Only standalone faces used in 3D preview
  const showcaseStandalone = [
    'dirt.png',
    'crafting_table_top.png',
    'crafting_table_side.png',
    'furnace_front.png',
    'furnace_side.png',
    'furnace_top.png',
    'chest_front.png',
    'chest_side.png',
    'chest_top.png',
    'chest_back.png',
    'moonstone_chest_front.png',
    'moonstone_chest_side.png',
    'moonstone_chest_top.png',
    'moonstone_chest_bottom.png',
    'moonstone_chest_back.png',
    'bread_block_top.png',
    'bread_block_side.png',
    'bread_block_front.png',
    'bread_block_back.png',
    'bread_block_bottom.png',
  ];
  for (const file of showcaseStandalone) {
    const src = standaloneImages[file];
    if (src) {
      map[file] = sourceToDataUrl(src);
    }
  }

  return map;
}

export async function extractZipTexturesFor3D(zip: JSZip): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const entries = Object.values(zip.files);
  for (const entry of entries) {
    if (entry.dir) continue;
    const lower = entry.name.toLowerCase();
    if (!lower.endsWith('.png')) continue;
    const baseName = entry.name.split('/').pop() || '';
    if (!baseName) continue;
    const b64 = await entry.async('base64');
    out[baseName.toLowerCase()] = `data:image/png;base64,${b64}`;
  }
  return out;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function loadOfficialBloxdDefaultInputs(): Promise<{
  barrelImages: Partial<Record<'side' | 'top' | 'bottom', { img: HTMLImageElement; url: string; label: string }>>;
  baseImages: Record<string, { img: HTMLImageElement; url: string; label: string }>;
  standaloneImages: Record<string, { img: HTMLImageElement; url: string; label: string }>;
}> {
  const basePath = '/assets/bloxd/default';

  const barrelFiles: Record<'side' | 'top' | 'bottom', string> = {
    side: 'apple_block_side.png',
    top: 'apple_block_top.png',
    bottom: 'apple_block_side.png',
  };

  // All verified to exist inside /public/assets/bloxd/default/
  const baseFileMap: Record<string, string> = {
    planks: 'planks_maple.png',
    logs: 'log_maple.png',
    leaves: 'leaves_maple.png',
    wool: 'wool_colored_white.png',
    glass: 'glass.png',
    stone: 'stone.png',
    smooth_stone: 'smooth_stone.png',
    stonebrick: 'stonebrick.png',
    messy_stone: 'messy_stone.png',
    ores: 'coal_ore.png',
    mineral_blocks: 'iron_block.png',
    grass: 'grass_top.png',
    grass_side: 'grass_block_side.png',
    sand: 'sand.png',
    sandstone: 'sandstone_normal.png',
    sandstone_brick: 'sandstone_brick.png',
    sandstone_top: 'sandstone_top.png',
    snow: 'snow.png',
  };

  const standaloneFiles = [
    'dirt.png',
    'bread_block_top.png',
    'bread_block_side.png',
    'bread_block_front.png',
    'bread_block_back.png',
    'bread_block_bottom.png',
    'stonebrick_mossy.png',
    'stonebrick_cracked.png',
    'snowy_messy_stone.png',
    'snowy_messy_stone_side.png',
    'cobblestone_mossy.png',
    'chiseled_sandstone.png',
    'ice.png',
    'crafting_table_top.png',
    'crafting_table_side.png',
    'furnace_front.png',
    'furnace_side.png',
    'furnace_top.png',
    'chest_front.png',
    'chest_side.png',
    'chest_top.png',
    'chest_back.png',
    'obsidian.png',
    'bedrock.png',
    'end_stone.png',
    'cactus_side.png',
    'cactus_top.png',
    'watermelon_side.png',
    'watermelon_top.png',
    'moonstone_explosive_side.png',
    'moonstone_explosive_top.png',
  ];

  const barrelEntries = await Promise.all(
    (Object.entries(barrelFiles) as Array<['side' | 'top' | 'bottom', string]>).map(async ([k, file]) => {
      const url = `${basePath}/${file}`;
      const img = await loadImageFromUrl(url);
      return img ? ([k, { img, url: sourceToDataUrl(img), label: `Default2 ${file}` }] as const) : null;
    })
  );

  const baseEntries = await Promise.all(
    Object.entries(baseFileMap).map(async ([id, file]) => {
      const url = `${basePath}/${file}`;
      const img = await loadImageFromUrl(url);
      return img ? ([id, { img, url: sourceToDataUrl(img), label: `Default2 ${file}` }] as const) : null;
    })
  );

  const standaloneEntries = await Promise.all(
    standaloneFiles.map(async (file) => {
      const url = `${basePath}/${file}`;
      const img = await loadImageFromUrl(url);
      if (!img) return null;
      return [file, { img, url: sourceToDataUrl(img), label: `Default2 ${file}` }] as const;
    })
  );

  return {
    barrelImages: Object.fromEntries(barrelEntries.filter((x): x is NonNullable<typeof x> => Boolean(x))),
    baseImages: Object.fromEntries(baseEntries.filter((x): x is NonNullable<typeof x> => Boolean(x))),
    standaloneImages: Object.fromEntries(standaloneEntries.filter((x): x is NonNullable<typeof x> => Boolean(x))),
  };
}

export async function generateBloxdPackZip(options: GeneratePackOptions): Promise<GeneratePackResult> {
  const {
    fallbackZip,
    barrelImages,
    foodStates,
    keepBarrelBodyUntinted = true,
    grayOnlyTint = false,
    autoGrayscaleBase = true,
    baseImages,
    variantStates,
    standaloneImages,
    onProgress,
  } = options;

  const outZip = new JSZip();
  const writtenPaths = new Set<string>();
  const previewEntries: GeneratedTextureEntry[] = [];
  const textureMap: Record<string, string> = {};
  let generatedCount = 0;

  const writePngBase64 = (fileName: string, dataUrl: string) => {
    const cleanPath = `textures/${fileName}`;
    const b64 = dataUrl.split(',')[1];
    if (!b64) return;
    outZip.file(cleanPath, b64, { base64: true });
    writtenPaths.add(cleanPath.toLowerCase());
    textureMap[fileName.toLowerCase()] = dataUrl;
    generatedCount++;
    if (previewEntries.length < 72) {
      previewEntries.push({ path: cleanPath, fileName, dataUrl });
    }
  };

  let totalTasks = STANDALONE_BLOCKS.length + FOOD_BARREL_ITEMS.length;
  BASE_CONFIGS.forEach((c) => (totalTasks += c.variants.length));
  let completed = 0;

  const bump = (label: string) => {
    completed++;
    const pct = Math.min(95, Math.round((completed / Math.max(1, totalTasks)) * 88));
    onProgress?.(pct, label);
  };

  const yieldThread = () => new Promise((r) => setTimeout(r, 0));

  // 1. Food Barrels
  const bSide = barrelImages.side || null;
  const bTop = barrelImages.top || barrelImages.side || null;
  const bBottom = barrelImages.bottom || barrelImages.side || null;
  const untintedSideUrl = bSide ? sourceToDataUrl(bSide) : null;
  const untintedBottomUrl = bBottom ? sourceToDataUrl(bBottom) : null;

  for (let i = 0; i < FOOD_BARREL_ITEMS.length; i++) {
    const item = FOOD_BARREL_ITEMS[i];
    const state = foodStates[i] || { checked: true, color: item.color };

    if (state.checked) {
      if (bTop) {
        writePngBase64(
          `${item.prefix}_top.png`,
          vibrantTintToDataUrl(
            bTop,
            state.color,
            false,
            keepBarrelBodyUntinted ? 'barrel-top' : 'full',
            grayOnlyTint,
            false
          )
        );
      }
      if (bSide) {
        writePngBase64(
          `${item.prefix}_side.png`,
          keepBarrelBodyUntinted
            ? untintedSideUrl!
            : vibrantTintToDataUrl(bSide, state.color, false, 'full', grayOnlyTint, false)
        );
      }
      if (bBottom) {
        writePngBase64(
          `${item.prefix}_bottom.png`,
          keepBarrelBodyUntinted
            ? untintedBottomUrl!
            : vibrantTintToDataUrl(bBottom, state.color, false, 'full', grayOnlyTint, false)
        );
      }
    }
    bump(`Food barrel: ${item.name}`);
    if (i % 4 === 0) await yieldThread();
  }

  // 2. Neutral Grayscale Base Families & All Official Variants
  for (const config of BASE_CONFIGS) {
    const baseImg = baseImages[config.id];
    const states = variantStates[config.id] || [];
    const isSpecialPreserve = config.tintMode === 'ore-veins' || config.tintMode === 'grass-side';

    for (let i = 0; i < config.variants.length; i++) {
      const v = config.variants[i];
      const st = states[i] || { checked: true, color: v.color };

      if (baseImg && st.checked) {
        const tintedUrl = vibrantTintToDataUrl(
          baseImg,
          st.color,
          !!config.isGlass,
          config.tintMode || 'full',
          grayOnlyTint,
          autoGrayscaleBase && !isSpecialPreserve
        );
        writePngBase64(v.file, tintedUrl);
      }
      bump(`Variant: ${v.name}`);
      if (i % 6 === 0) await yieldThread();
    }
  }

  // 3. Standalone Multi-Face & Unique Blocks
  for (let i = 0; i < STANDALONE_BLOCKS.length; i++) {
    const blk = STANDALONE_BLOCKS[i];
    const userSrc = standaloneImages[blk.file];
    if (userSrc) {
      writePngBase64(blk.file, sourceToDataUrl(userSrc));
    }
    bump(`Standalone: ${blk.name}`);
    if (i % 8 === 0) await yieldThread();
  }

  // 4. Full Fallback ZIP Pass-Through
  let fallbackPreservedCount = 0;
  if (fallbackZip) {
    onProgress?.(92, 'Preserving untouched official pack files...');
    const entries = Object.values(fallbackZip.files);
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.dir) continue;
      const normalized = entry.name.replace(/^\/+/, '');
      const isRootPng = !normalized.includes('/') && normalized.toLowerCase().endsWith('.png');
      const targetPath = isRootPng ? `textures/${normalized}` : normalized;

      if (!writtenPaths.has(targetPath.toLowerCase())) {
        const bytes = await entry.async('uint8array');
        outZip.file(targetPath, bytes);
        writtenPaths.add(targetPath.toLowerCase());
        fallbackPreservedCount++;
      }
      if (i % 30 === 0) await yieldThread();
    }
  }

  onProgress?.(97, 'Compressing Bloxd.io ZIP archive...');
  await yieldThread();

  const blob = await outZip.generateAsync({ type: 'blob', compression: 'STORE' });
  onProgress?.(100, 'Pack generated successfully');

  return {
    blob,
    totalFiles: writtenPaths.size,
    generatedCount,
    fallbackPreservedCount,
    previewEntries,
    textureMap,
  };
}
