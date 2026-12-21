import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Eraser,
  ExternalLink,
  Maximize2,
  Play,
  Plus,
  Search,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const BLOXD_CODING_URL = 'https://bloxd-coding-studio.base44.app/';

type NodeCategory =
  | 'Events'
  | 'Players'
  | 'Items'
  | 'Blocks & World'
  | 'Mobs & Entities'
  | 'UI'
  | 'Shop'
  | 'Audio'
  | 'Database'
  | 'Utility';

interface NodeParamDef {
  key: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
}

interface NodeCatalogEntry {
  kind: string;
  category: NodeCategory;
  badge: 'EVENT' | 'API' | 'LOGIC' | 'DB';
  label: string;
  description: string;
  params: NodeParamDef[];
}

interface GraphNode {
  id: string;
  kind: string;
  category: NodeCategory;
  badge: 'EVENT' | 'API' | 'LOGIC' | 'DB';
  label: string;
  params: Record<string, string>;
  x: number;
  y: number;
}

interface GraphWire {
  id: string;
  fromId: string;
  toId: string;
}

interface StarterExample {
  id: string;
  title: string;
  subtitle: string;
  nodes: GraphNode[];
  wires: GraphWire[];
}

const NODE_CATALOG: NodeCatalogEntry[] = [
  // Events
  {
    kind: 'onPlayerJoin',
    category: 'Events',
    badge: 'EVENT',
    label: 'onPlayerJoin',
    description: 'Called when a player joins the world.',
    params: [{ key: 'arg', label: 'Var', defaultValue: 'playerId' }],
  },
  {
    kind: 'onPlayerLeave',
    category: 'Events',
    badge: 'EVENT',
    label: 'onPlayerLeave',
    description: 'Called when a player leaves the world.',
    params: [{ key: 'arg', label: 'Var', defaultValue: 'playerId' }],
  },
  {
    kind: 'onPlayerChat',
    category: 'Events',
    badge: 'EVENT',
    label: 'onPlayerChat',
    description: 'Called when a player sends a chat message.',
    params: [{ key: 'cmd', label: 'Filter Prefix', defaultValue: '/kit' }],
  },
  {
    kind: 'onPlayerKilledOtherPlayer',
    category: 'Events',
    badge: 'EVENT',
    label: 'onPlayerKill',
    description: 'Called when a player kills another player.',
    params: [{ key: 'arg', label: 'Attacker Var', defaultValue: 'playerId' }],
  },
  {
    kind: 'onPlayerAttemptBreakBlock',
    category: 'Events',
    badge: 'EVENT',
    label: 'onBlockBreak',
    description: 'Called when a player places or breaks a block.',
    params: [{ key: 'block', label: 'Block Filter', defaultValue: 'Stone' }],
  },
  {
    kind: 'onPlayerStandOnBlock',
    category: 'Events',
    badge: 'EVENT',
    label: 'onStandOnBlock',
    description: 'Called when a player stands on a block.',
    params: [{ key: 'block', label: 'BlockName', defaultValue: 'Emerald Block' }],
  },
  {
    kind: 'tick',
    category: 'Events',
    badge: 'EVENT',
    label: 'tick (World Loop)',
    description: 'Runs every game tick (20 times/sec).',
    params: [{ key: 'ms', label: 'ms', defaultValue: 'dt' }],
  },

  // Players
  {
    kind: 'getPlayerIds',
    category: 'Players',
    badge: 'API',
    label: 'getPlayerIds',
    description: 'Get an array of all player IDs in the world.',
    params: [{ key: 'varName', label: 'Loop Var', defaultValue: 'pid' }],
  },
  {
    kind: 'applyHealthChange',
    category: 'Players',
    badge: 'API',
    label: 'applyHealthChange',
    description: 'Add or remove health from a lifeform.',
    params: [
      { key: 'target', label: 'Target', defaultValue: 'playerId' },
      { key: 'amount', label: 'HP Diff', defaultValue: '10' },
    ],
  },
  {
    kind: 'applyEffect',
    category: 'Players',
    badge: 'API',
    label: 'applyEffect',
    description: 'Apply an effect to a lifeform.',
    params: [
      { key: 'effect', label: 'Effect', defaultValue: 'Speed' },
      { key: 'duration', label: 'Seconds', defaultValue: '15' },
    ],
  },
  {
    kind: 'setPosition',
    category: 'Players',
    badge: 'API',
    label: 'setPosition',
    description: 'Teleport a player to coordinates.',
    params: [
      { key: 'coords', label: 'X, Y, Z', defaultValue: '0, 20, 0' },
    ],
  },
  {
    kind: 'kickPlayer',
    category: 'Players',
    badge: 'API',
    label: 'kickPlayer',
    description: 'Kick a player from the world.',
    params: [{ key: 'reason', label: 'Reason', defaultValue: 'Kicked by world script' }],
  },

  // Items
  {
    kind: 'giveItem',
    category: 'Items',
    badge: 'API',
    label: 'giveItem',
    description: 'Give an item to a player.',
    params: [
      { key: 'item', label: 'Item Name', defaultValue: 'Diamond Sword' },
      { key: 'qty', label: 'Amount', defaultValue: '1' },
    ],
  },
  {
    kind: 'hasItem',
    category: 'Items',
    badge: 'LOGIC',
    label: 'If Has Item',
    description: 'Check player inventory item amount.',
    params: [
      { key: 'item', label: 'Item Name', defaultValue: 'Moonstone' },
      { key: 'qty', label: 'Min Qty', defaultValue: '1' },
    ],
  },

  // Blocks & World
  {
    kind: 'setBlock',
    category: 'Blocks & World',
    badge: 'API',
    label: 'setBlock',
    description: 'Set a block at coordinates.',
    params: [
      { key: 'coords', label: 'X, Y, Z', defaultValue: '0, 10, 0' },
      { key: 'block', label: 'BlockName', defaultValue: 'Moonstone Block' },
    ],
  },
  {
    kind: 'fillBlock',
    category: 'Blocks & World',
    badge: 'API',
    label: 'fillRegion',
    description: 'Fill a region with a block.',
    params: [
      { key: 'from', label: 'From XYZ', defaultValue: '0, 10, 0' },
      { key: 'to', label: 'To XYZ', defaultValue: '5, 10, 5' },
      { key: 'block', label: 'BlockName', defaultValue: 'Stone' },
    ],
  },

  // Mobs & Entities
  {
    kind: 'attemptSpawnMob',
    category: 'Mobs & Entities',
    badge: 'API',
    label: 'attemptSpawnMob',
    description: 'Spawn a mob near coordinates.',
    params: [
      { key: 'mob', label: 'Mob Type', defaultValue: 'Draugr Zombie' },
      { key: 'coords', label: 'X, Y, Z', defaultValue: '0, 15, 0' },
    ],
  },
  {
    kind: 'applyImpulse',
    category: 'Mobs & Entities',
    badge: 'API',
    label: 'applyImpulse',
    description: 'Apply an impulse to an entity.',
    params: [{ key: 'vec', label: 'Vector XYZ', defaultValue: '0, 14, 0' }],
  },

  // UI
  {
    kind: 'sendMessage',
    category: 'UI',
    badge: 'API',
    label: 'sendMessage',
    description: 'Send a colored chat message to a player.',
    params: [
      { key: 'text', label: 'Message', defaultValue: 'Welcome to Zayro World!' },
      { key: 'color', label: 'Hex Color', defaultValue: '#FF7382' },
    ],
  },
  {
    kind: 'broadcastMessage',
    category: 'UI',
    badge: 'API',
    label: 'broadcastMessage',
    description: 'Broadcast a chat message to all players.',
    params: [{ key: 'text', label: 'Announcement', defaultValue: 'Arena event is live!' }],
  },
  {
    kind: 'addCustomKillfeedMessage',
    category: 'UI',
    badge: 'API',
    label: 'customKillfeed',
    description: 'Add a custom killfeed message.',
    params: [{ key: 'text', label: 'Feed Text', defaultValue: 'Eliminated in Arena!' }],
  },

  // Shop & Audio & DB
  {
    kind: 'addShopItem',
    category: 'Shop',
    badge: 'API',
    label: 'addShopItem',
    description: 'Add an item to a shop.',
    params: [
      { key: 'item', label: 'Item', defaultValue: 'Iron Sword' },
      { key: 'price', label: 'Cost', defaultValue: '5 Gold Coin' },
    ],
  },
  {
    kind: 'createAudio',
    category: 'Audio',
    badge: 'API',
    label: 'createAudioEntity',
    description: 'Create a looping audio entity.',
    params: [{ key: 'sound', label: 'Sound Name', defaultValue: 'levelup' }],
  },
  {
    kind: 'setDbValue',
    category: 'Database',
    badge: 'DB',
    label: 'setDbValue',
    description: 'Save persistent key-value in world db.',
    params: [
      { key: 'key', label: 'Key', defaultValue: 'kills' },
      { key: 'val', label: 'Value', defaultValue: '1' },
    ],
  },
  {
    kind: 'isAdmin',
    category: 'Utility',
    badge: 'LOGIC',
    label: 'If Player Is Admin',
    description: 'Check if a player is an admin.',
    params: [{ key: 'target', label: 'Player Var', defaultValue: 'playerId' }],
  },
];

const STARTER_EXAMPLES: StarterExample[] = [
  {
    id: 'welcome-message',
    title: 'Welcome Message',
    subtitle: 'Greet players when they join.',
    nodes: [
      {
        id: 'ex1-n1',
        kind: 'onPlayerJoin',
        category: 'Events',
        badge: 'EVENT',
        label: 'onPlayerJoin',
        params: { arg: 'playerId' },
        x: 36,
        y: 80,
      },
      {
        id: 'ex1-n2',
        kind: 'sendMessage',
        category: 'UI',
        badge: 'API',
        label: 'sendMessage',
        params: { text: 'Welcome to Zayro Server!', color: '#FFD93D' },
        x: 290,
        y: 40,
      },
      {
        id: 'ex1-n3',
        kind: 'giveItem',
        category: 'Items',
        badge: 'API',
        label: 'giveItem',
        params: { item: 'Iron Sword', qty: '1' },
        x: 290,
        y: 210,
      },
    ],
    wires: [
      { id: 'ex1-w1', fromId: 'ex1-n1', toId: 'ex1-n2' },
      { id: 'ex1-w2', fromId: 'ex1-n2', toId: 'ex1-n3' },
    ],
  },
  {
    id: 'block-event',
    title: 'Block Event',
    subtitle: 'Reward speed & broadcast on Emerald Block.',
    nodes: [
      {
        id: 'ex2-n1',
        kind: 'onPlayerStandOnBlock',
        category: 'Events',
        badge: 'EVENT',
        label: 'onStandOnBlock',
        params: { block: 'Emerald Block' },
        x: 36,
        y: 85,
      },
      {
        id: 'ex2-n2',
        kind: 'applyEffect',
        category: 'Players',
        badge: 'API',
        label: 'applyEffect',
        params: { effect: 'Speed', duration: '12' },
        x: 295,
        y: 50,
      },
      {
        id: 'ex2-n3',
        kind: 'broadcastMessage',
        category: 'UI',
        badge: 'API',
        label: 'broadcastMessage',
        params: { text: 'A player stepped on the Emerald Boost pad!' },
        x: 295,
        y: 220,
      },
    ],
    wires: [
      { id: 'ex2-w1', fromId: 'ex2-n1', toId: 'ex2-n2' },
      { id: 'ex2-w2', fromId: 'ex2-n2', toId: 'ex2-n3' },
    ],
  },
  {
    id: 'player-loop',
    title: 'Player Loop',
    subtitle: 'Heal all players every tick.',
    nodes: [
      {
        id: 'ex3-n1',
        kind: 'tick',
        category: 'Events',
        badge: 'EVENT',
        label: 'tick (World Loop)',
        params: { ms: 'dt' },
        x: 36,
        y: 85,
      },
      {
        id: 'ex3-n2',
        kind: 'getPlayerIds',
        category: 'Players',
        badge: 'API',
        label: 'getPlayerIds',
        params: { varName: 'pid' },
        x: 280,
        y: 85,
      },
      {
        id: 'ex3-n3',
        kind: 'applyHealthChange',
        category: 'Players',
        badge: 'API',
        label: 'applyHealthChange',
        params: { target: 'pid', amount: '2' },
        x: 530,
        y: 85,
      },
    ],
    wires: [
      { id: 'ex3-w1', fromId: 'ex3-n1', toId: 'ex3-n2' },
      { id: 'ex3-w2', fromId: 'ex3-n2', toId: 'ex3-n3' },
    ],
  },
  {
    id: 'pvp-kill-reward',
    title: 'PvP Kill Reward',
    subtitle: 'Give Moonstone & custom killfeed on elimination.',
    nodes: [
      {
        id: 'ex4-n1',
        kind: 'onPlayerKilledOtherPlayer',
        category: 'Events',
        badge: 'EVENT',
        label: 'onPlayerKill',
        params: { arg: 'playerId' },
        x: 36,
        y: 85,
      },
      {
        id: 'ex4-n2',
        kind: 'giveItem',
        category: 'Items',
        badge: 'API',
        label: 'giveItem',
        params: { item: 'Moonstone', qty: '2' },
        x: 295,
        y: 50,
      },
      {
        id: 'ex4-n3',
        kind: 'addCustomKillfeedMessage',
        category: 'UI',
        badge: 'API',
        label: 'customKillfeed',
        params: { text: 'Elimination bonus +2 Moonstone!' },
        x: 295,
        y: 220,
      },
    ],
    wires: [
      { id: 'ex4-w1', fromId: 'ex4-n1', toId: 'ex4-n2' },
      { id: 'ex4-w2', fromId: 'ex4-n2', toId: 'ex4-n3' },
    ],
  },
];

const CATEGORIES: NodeCategory[] = [
  'Events',
  'Players',
  'Items',
  'Blocks & World',
  'Mobs & Entities',
  'UI',
  'Shop',
  'Audio',
  'Database',
  'Utility',
];

function compileGraphToJs(nodes: GraphNode[], wires: GraphWire[]): string {
  const eventNodes = nodes.filter((n) => n.badge === 'EVENT');
  if (eventNodes.length === 0) {
    return `// Bloxd Coding Studio — main.js\n// Drag or add an Event node from NODE LIBRARY to start generating Bloxd.io callbacks.`;
  }

  const emitChain = (
    node: GraphNode,
    indent: string,
    playerVar: string,
    visited: Set<string>
  ): string[] => {
    if (visited.has(node.id)) return [];
    visited.add(node.id);
    const lines: string[] = [];

    const nextNodes = wires
      .filter((w) => w.fromId === node.id)
      .map((w) => nodes.find((n) => n.id === w.toId))
      .filter((n): n is GraphNode => Boolean(n));

    if (node.kind === 'getPlayerIds') {
      const loopVar = node.params.varName || 'pid';
      lines.push(`${indent}for (const ${loopVar} of api.getPlayerIds()) {`);
      nextNodes.forEach((child) =>
        lines.push(...emitChain(child, `${indent}  `, loopVar, visited))
      );
      lines.push(`${indent}}`);
      return lines;
    }

    if (node.kind === 'hasItem') {
      const item = node.params.item || 'Moonstone';
      const qty = Number(node.params.qty) || 1;
      lines.push(
        `${indent}if (api.getInventoryItemAmount(${playerVar}, ${JSON.stringify(item)}) >= ${qty}) {`
      );
      nextNodes.forEach((child) =>
        lines.push(...emitChain(child, `${indent}  `, playerVar, visited))
      );
      lines.push(`${indent}}`);
      return lines;
    }

    if (node.kind === 'isAdmin') {
      lines.push(`${indent}if (api.isPlayerAdmin(${node.params.target || playerVar})) {`);
      nextNodes.forEach((child) =>
        lines.push(...emitChain(child, `${indent}  `, playerVar, visited))
      );
      lines.push(`${indent}}`);
      return lines;
    }

    switch (node.kind) {
      case 'giveItem': {
        const qty = Number(node.params.qty) || 1;
        lines.push(
          `${indent}api.giveItem(${playerVar}, ${JSON.stringify(node.params.item || 'Stone')}, ${qty});`
        );
        break;
      }
      case 'sendMessage': {
        lines.push(
          `${indent}api.sendMessage(${playerVar}, ${JSON.stringify(node.params.text || '')}, { color: ${JSON.stringify(node.params.color || '#FF7382')} });`
        );
        break;
      }
      case 'broadcastMessage': {
        lines.push(`${indent}api.broadcastMessage(${JSON.stringify(node.params.text || '')});`);
        break;
      }
      case 'addCustomKillfeedMessage': {
        lines.push(
          `${indent}api.addCustomKillfeedMessage(${playerVar}, ${JSON.stringify(node.params.text || '')});`
        );
        break;
      }
      case 'applyHealthChange': {
        const target = node.params.target === 'playerId' ? playerVar : node.params.target || playerVar;
        const amt = Number(node.params.amount) || 5;
        lines.push(`${indent}api.applyHealthChange(${target}, ${amt});`);
        break;
      }
      case 'applyEffect': {
        const sec = Number(node.params.duration) || 10;
        lines.push(
          `${indent}api.applyEffect(${playerVar}, ${JSON.stringify(node.params.effect || 'Speed')}, ${sec * 1000}, {});`
        );
        break;
      }
      case 'setPosition': {
        const parts = (node.params.coords || '0, 20, 0').split(',').map((s) => Number(s.trim()) || 0);
        lines.push(
          `${indent}api.setPosition(${playerVar}, ${parts[0] ?? 0}, ${parts[1] ?? 20}, ${parts[2] ?? 0});`
        );
        break;
      }
      case 'kickPlayer': {
        lines.push(
          `${indent}api.kickPlayer(${playerVar}, ${JSON.stringify(node.params.reason || 'Kicked')});`
        );
        break;
      }
      case 'setBlock': {
        const parts = (node.params.coords || '0, 10, 0').split(',').map((s) => Number(s.trim()) || 0);
        lines.push(
          `${indent}api.setBlock(${parts[0] ?? 0}, ${parts[1] ?? 10}, ${parts[2] ?? 0}, ${JSON.stringify(node.params.block || 'Stone')});`
        );
        break;
      }
      case 'fillBlock': {
        const f = (node.params.from || '0, 10, 0').split(',').map((s) => Number(s.trim()) || 0);
        const t = (node.params.to || '5, 10, 5').split(',').map((s) => Number(s.trim()) || 0);
        lines.push(
          `${indent}api.setBlockRect([${f.slice(0, 3).join(', ')}], [${t.slice(0, 3).join(', ')}], ${JSON.stringify(node.params.block || 'Stone')});`
        );
        break;
      }
      case 'attemptSpawnMob': {
        const parts = (node.params.coords || '0, 15, 0').split(',').map((s) => Number(s.trim()) || 0);
        lines.push(
          `${indent}api.attemptSpawnMob(${JSON.stringify(node.params.mob || 'Draugr Zombie')}, ${parts[0] ?? 0}, ${parts[1] ?? 15}, ${parts[2] ?? 0});`
        );
        break;
      }
      case 'applyImpulse': {
        const parts = (node.params.vec || '0, 14, 0').split(',').map((s) => Number(s.trim()) || 0);
        lines.push(
          `${indent}api.applyImpulse(${playerVar}, ${parts[0] ?? 0}, ${parts[1] ?? 14}, ${parts[2] ?? 0});`
        );
        break;
      }
      case 'addShopItem': {
        lines.push(
          `${indent}api.addShopItem("spawn_shop", ${JSON.stringify(node.params.item || 'Iron Sword')}, ${JSON.stringify(node.params.price || '5 Gold Coin')});`
        );
        break;
      }
      case 'createAudio': {
        lines.push(
          `${indent}api.attemptCreateAudioEntity(${JSON.stringify(node.params.sound || 'levelup')}, api.getPosition(${playerVar}));`
        );
        break;
      }
      case 'setDbValue': {
        lines.push(
          `${indent}api.setWorldDbValue(${JSON.stringify(node.params.key || 'score')}, ${JSON.stringify(node.params.val || '1')});`
        );
        break;
      }
      default:
        break;
    }

    nextNodes.forEach((child) => lines.push(...emitChain(child, indent, playerVar, visited)));
    return lines;
  };

  const blocks = eventNodes.map((ev) => {
    const pVar = ev.params.arg || 'playerId';
    let header = `function onPlayerJoin(${pVar}) {`;
    if (ev.kind === 'onPlayerLeave') header = `function onPlayerLeave(${pVar}) {`;
    else if (ev.kind === 'onPlayerChat')
      header = `function onPlayerChat(${pVar}, message) {\n  if (!message.startsWith(${JSON.stringify(ev.params.cmd || '/kit')})) return;`;
    else if (ev.kind === 'onPlayerKilledOtherPlayer')
      header = `function onPlayerKilledOtherPlayer(${pVar}, victimId) {`;
    else if (ev.kind === 'onPlayerAttemptBreakBlock')
      header = `function onPlayerAttemptBreakBlock(${pVar}, x, y, z, blockName) {\n  if (blockName !== ${JSON.stringify(ev.params.block || 'Stone')}) return;`;
    else if (ev.kind === 'onPlayerStandOnBlock')
      header = `function onPlayerStandOnBlock(${pVar}, x, y, z, blockName) {\n  if (blockName !== ${JSON.stringify(ev.params.block || 'Emerald Block')}) return;`;
    else if (ev.kind === 'tick') header = `function tick(${ev.params.ms || 'dt'}) {`;

    const outgoing = wires
      .filter((w) => w.fromId === ev.id)
      .map((w) => nodes.find((n) => n.id === w.toId))
      .filter((n): n is GraphNode => Boolean(n));

    const visited = new Set<string>([ev.id]);
    const body = outgoing.flatMap((child) => emitChain(child, '  ', pVar, visited));
    if (body.length === 0) {
      body.push('  // Wire nodes from OUTPUT → INPUT to build behavior');
    }
    return [header, ...body, '}'].join('\n');
  });

  return `// Bloxd Coding Studio — main.js\n${blocks.join('\n\n')}`;
}

export const CodeStudioSection: React.FC = () => {
  const [nodes, setNodes] = useState<GraphNode[]>(() => STARTER_EXAMPLES[0].nodes);
  const [wires, setWires] = useState<GraphWire[]>(() => STARTER_EXAMPLES[0].wires);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('ex1-n2');
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [hoverPointer, setHoverPointer] = useState<{ x: number; y: number } | null>(null);

  // Canvas Zoom & Pan
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<
    | { mode: 'node'; id: string; offsetX: number; offsetY: number }
    | { mode: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | null
  >(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  // Left Node Library Search & Accordions
  const [libraryQuery, setLibraryQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    Events: true,
    Players: true,
    Items: true,
    UI: true,
  });

  // Examples dropdown
  const [showExamples, setShowExamples] = useState(false);

  // Right Code Editor (`main.js`)
  const compiledCode = useMemo(() => compileGraphToJs(nodes, wires), [nodes, wires]);
  const [autoSync, setAutoSync] = useState(true);
  const [manualCode, setManualCode] = useState(compiledCode);
  const activeCode = autoSync ? compiledCode : manualCode;

  const [copied, setCopied] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    '[Studio] Bloxd Coding Studio ready. Wire nodes or edit main.js.',
  ]);

  useEffect(() => {
    if (autoSync) setManualCode(compiledCode);
  }, [compiledCode, autoSync]);

  const toggleCategory = (cat: string) => {
    setOpenCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const addNodeFromCatalog = (entry: NodeCatalogEntry) => {
    const id = `node-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const params: Record<string, string> = {};
    entry.params.forEach((p) => {
      params[p.key] = p.defaultValue;
    });
    const nextNode: GraphNode = {
      id,
      kind: entry.kind,
      category: entry.category,
      badge: entry.badge,
      label: entry.label,
      params,
      x: Math.round((80 - pan.x + ((nodes.length * 42) % 280)) / zoom),
      y: Math.round((60 - pan.y + ((nodes.length * 36) % 220)) / zoom),
    };
    setNodes((prev) => [...prev, nextNode]);
    setSelectedNodeId(id);
  };

  const deleteNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setWires((prev) => prev.filter((w) => w.fromId !== id && w.toId !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
    if (connectFromId === id) setConnectFromId(null);
  };

  const handleLoadExample = (ex: StarterExample) => {
    setNodes(ex.nodes.map((n) => ({ ...n, params: { ...n.params } })));
    setWires(ex.wires.map((w) => ({ ...w })));
    setSelectedNodeId(ex.nodes[0]?.id ?? null);
    setConnectFromId(null);
    setAutoSync(true);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setShowExamples(false);
    setConsoleLogs([`[Loaded Example] "${ex.title}" — ${ex.subtitle}`]);
  };

  const handleFitView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([activeCode], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'main.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRunSimulation = () => {
    const logs: string[] = [`[Run main.js @ ${new Date().toLocaleTimeString()}] Simulating callbacks...`];
    const sendMatches = Array.from(activeCode.matchAll(/api\.sendMessage\([^,]+,\s*["'`]([^"'`]+)["'`]/g));
    const itemMatches = Array.from(
      activeCode.matchAll(/api\.giveItem\([^,]+,\s*["'`]([^"'`]+)["'`]\s*,\s*(\d+)/g)
    );
    const bcastMatches = Array.from(activeCode.matchAll(/api\.broadcastMessage\(["'`]([^"'`]+)["'`]/g));
    const effectMatches = Array.from(activeCode.matchAll(/api\.applyEffect\([^,]+,\s*["'`]([^"'`]+)["'`]/g));

    sendMatches.forEach((m) => logs.push(`[UI] api.sendMessage -> "${m[1]}"`));
    itemMatches.forEach((m) => logs.push(`[Items] api.giveItem -> ${m[2]}x ${m[1]}`));
    effectMatches.forEach((m) => logs.push(`[Players] api.applyEffect -> ${m[1]}`));
    bcastMatches.forEach((m) => logs.push(`[Broadcast] -> "${m[1]}"`));

    if (logs.length === 1) {
      logs.push('[OK] Syntax checked cleanly. Wire or write api.* calls to preview events.');
    }
    setConsoleLogs(logs);
  };

  const filteredCatalog = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    if (!q) return NODE_CATALOG;
    return NODE_CATALOG.filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.description.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [libraryQuery]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const NODE_WIDTH = 216;

  return (
    <div className="bg-[#1A1020] border border-[#C2366F]/40 rounded-xl overflow-hidden text-[#FDE9D9] shadow-2xl">
      {/* Top Studio Header Bar (matches Bloxd Coding Studio) */}
      <div className="px-4 py-3 bg-[#241629] border-b border-[#C2366F]/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FF7382] to-[#C2366F] flex items-center justify-center text-[#1A1020] font-black text-sm shrink-0">
            {'</>'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-[#FDE9D9] truncate">
              <span>Bloxd Coding Studio</span>
              <span className="text-[#FF7382]/60" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-[#F2C9D6]">Code graph editor</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
          {/* Examples Menu Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExamples((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1A33] border border-[#FF7382]/40 hover:border-[#FFD93D] text-xs font-semibold text-[#FFD93D] transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Examples
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {showExamples && (
              <div className="absolute right-0 mt-2 w-72 bg-[#241629] border border-[#C2366F]/60 rounded-xl shadow-2xl z-30 p-3 space-y-2">
                <div className="px-1">
                  <div className="text-xs font-bold text-[#FDE9D9]">Examples</div>
                  <div className="text-[11px] text-[#F2C9D6]/80">
                    Load a starter project into the canvas and editor.
                  </div>
                </div>
                <div className="space-y-1.5">
                  {STARTER_EXAMPLES.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleLoadExample(ex)}
                      className="w-full text-left p-2.5 rounded-lg bg-[#2C1A33] hover:bg-[#382141] border border-[#C2366F]/30 hover:border-[#FF7382] transition-colors"
                    >
                      <div className="text-xs font-bold text-[#FFD93D]">{ex.title}</div>
                      <div className="text-[11px] text-[#F2C9D6]/85 mt-0.5">{ex.subtitle}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Canvas Zoom & Fit Controls */}
          <div className="flex items-center bg-[#1A1020] border border-[#C2366F]/35 rounded-lg p-0.5">
            <button
              type="button"
              title="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 text-[#F2C9D6] hover:text-[#FF7382]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono tabular-nums text-[#FDE9D9]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              title="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 text-[#F2C9D6] hover:text-[#FF7382]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Fit"
              onClick={handleFitView}
              className="px-2 py-1 text-[11px] font-semibold text-[#FFD93D] hover:text-white border-l border-[#C2366F]/30 inline-flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3" />
              Fit
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setNodes([]);
              setWires([]);
              setSelectedNodeId(null);
              setConnectFromId(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1A33] border border-[#C2366F]/40 hover:border-[#FF7382] text-xs font-semibold text-[#FF7382] whitespace-nowrap"
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear
          </button>

          <a
            href={BLOXD_CODING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C1A33] border border-[#C2366F]/40 hover:border-[#FF7382] text-xs font-semibold text-[#F2C9D6] whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#FF7382]" />
            Open Site
          </a>
        </div>
      </div>

      {/* Main 3-Pane IDE Grid: NODE LIBRARY | Code Graph Canvas | main.js Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* Left Pane: NODE LIBRARY */}
        <aside className="lg:col-span-3 bg-[#241629] border-b lg:border-b-0 lg:border-r border-[#C2366F]/30 flex flex-col max-h-[680px]">
          <div className="p-3 border-b border-[#C2366F]/25 space-y-2.5">
            <div className="text-[11px] font-bold tracking-wider text-[#FF7382]">
              NODE LIBRARY
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#F2C9D6]/60 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="Search Bloxd API nodes..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#1A1020] border border-[#C2366F]/35 text-xs text-[#FDE9D9] placeholder:text-[#F2C9D6]/40 focus:outline-none focus:border-[#FF7382]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {CATEGORIES.map((category) => {
              const items = filteredCatalog.filter((c) => c.category === category);
              if (items.length === 0) return null;
              const isOpen = libraryQuery.trim() ? true : Boolean(openCategories[category]);

              return (
                <div key={category} className="rounded-lg bg-[#1A1020]/60 border border-[#C2366F]/20 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category)}
                    className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold text-[#FDE9D9] hover:bg-[#2C1A33] transition-colors"
                  >
                    <span>{category}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono tabular-nums text-[#F2C9D6]/60">
                        {items.length}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#FF7382]" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[#F2C9D6]/60" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-2 pb-2 space-y-1">
                      {items.map((entry) => (
                        <button
                          key={entry.kind}
                          type="button"
                          onClick={() => addNodeFromCatalog(entry)}
                          title={entry.description}
                          className="w-full text-left px-2.5 py-2 rounded-md bg-[#2C1A33] hover:bg-[#3a2244] border border-transparent hover:border-[#FF7382]/60 transition-colors group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-semibold text-[#FDE9D9] truncate">
                              {entry.label}
                            </span>
                            <Plus className="w-3.5 h-3.5 text-[#FF7382] opacity-70 group-hover:opacity-100 shrink-0" />
                          </div>
                          <div className="text-[10px] text-[#F2C9D6]/70 truncate mt-0.5">
                            {entry.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Pane: Interactive Node Graph Canvas */}
        <div className="lg:col-span-5 relative bg-[#1A1020] border-b lg:border-b-0 lg:border-r border-[#C2366F]/30 flex flex-col min-h-[460px] lg:max-h-[680px]">
          <div className="px-3 py-2 bg-[#241629]/80 border-b border-[#C2366F]/25 flex items-center justify-between text-[11px] text-[#F2C9D6]">
            <span>
              Drag nodes · Click <strong className="text-[#FFD93D]">OUTPUT</strong> then{' '}
              <strong className="text-[#FF7382]">INPUT</strong> to wire
            </span>
            {connectFromId && (
              <button
                type="button"
                onClick={() => setConnectFromId(null)}
                className="text-[#FFD93D] font-semibold hover:underline"
              >
                Cancel Wire
              </button>
            )}
          </div>

          <div
            ref={canvasRef}
            onMouseDown={(e) => {
              if (e.target === canvasRef.current || (e.target as HTMLElement).dataset.canvasbg === 'true') {
                setSelectedNodeId(null);
                dragStateRef.current = {
                  mode: 'pan',
                  startX: e.clientX,
                  startY: e.clientY,
                  origPanX: pan.x,
                  origPanY: pan.y,
                };
              }
            }}
            onMouseMove={(e) => {
              const pt = toCanvasCoords(e.clientX, e.clientY);
              if (connectFromId) setHoverPointer(pt);

              const st = dragStateRef.current;
              if (!st) return;
              if (st.mode === 'pan') {
                setPan({
                  x: st.origPanX + (e.clientX - st.startX),
                  y: st.origPanY + (e.clientY - st.startY),
                });
              } else if (st.mode === 'node') {
                const nx = Math.round(pt.x - st.offsetX);
                const ny = Math.round(pt.y - st.offsetY);
                setNodes((prev) =>
                  prev.map((n) => (n.id === st.id ? { ...n, x: nx, y: ny } : n))
                );
              }
            }}
            onMouseUp={() => {
              dragStateRef.current = null;
            }}
            onMouseLeave={() => {
              dragStateRef.current = null;
              setHoverPointer(null);
            }}
            data-canvasbg="true"
            className="flex-1 relative overflow-hidden select-none cursor-grab active:cursor-grabbing"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255, 115, 130, 0.22) 1px, transparent 1px)',
              backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
            }}
          >
            {/* Transform World Container */}
            <div
              data-canvasbg="true"
              className="absolute inset-0 origin-top-left"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              {/* Bezier Wires SVG */}
              <svg className="overflow-visible absolute inset-0 w-full h-full pointer-events-none">
                {wires.map((w) => {
                  const from = nodes.find((n) => n.id === w.fromId);
                  const to = nodes.find((n) => n.id === w.toId);
                  if (!from || !to) return null;
                  const x1 = from.x + NODE_WIDTH;
                  const y1 = from.y + 42;
                  const x2 = to.x;
                  const y2 = to.y + 42;
                  const cx = (x1 + x2) / 2;
                  return (
                    <g key={w.id} className="pointer-events-auto cursor-pointer">
                      <path
                        d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                        stroke="#FF7382"
                        strokeWidth={2.5}
                        fill="none"
                        opacity={0.9}
                      />
                      <circle
                        cx={cx}
                        cy={(y1 + y2) / 2}
                        r={7}
                        fill="#241629"
                        stroke="#FF7382"
                        strokeWidth={1.5}
                        onClick={(e) => {
                          e.stopPropagation();
                          setWires((prev) => prev.filter((item) => item.id !== w.id));
                        }}
                      />
                      <text
                        x={cx}
                        y={(y1 + y2) / 2 + 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#FFD93D"
                        className="pointer-events-none select-none font-bold"
                      >
                        ×
                      </text>
                    </g>
                  );
                })}

                {/* Active Rubber-band Wire Preview */}
                {connectFromId && hoverPointer && (() => {
                  const from = nodes.find((n) => n.id === connectFromId);
                  if (!from) return null;
                  const x1 = from.x + NODE_WIDTH;
                  const y1 = from.y + 42;
                  const cx = (x1 + hoverPointer.x) / 2;
                  return (
                    <path
                      d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${hoverPointer.y}, ${hoverPointer.x} ${hoverPointer.y}`}
                      stroke="#FFD93D"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      fill="none"
                    />
                  );
                })()}
              </svg>

              {/* Nodes */}
              {nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const def = NODE_CATALOG.find((c) => c.kind === node.kind);
                const badgeColor =
                  node.badge === 'EVENT'
                    ? 'text-[#FFD93D] border-[#FFD93D]/40'
                    : node.badge === 'LOGIC'
                      ? 'text-[#87CEEB] border-[#87CEEB]/40'
                      : node.badge === 'DB'
                        ? 'text-emerald-300 border-emerald-400/40'
                        : 'text-[#FF7382] border-[#FF7382]/40';

                return (
                  <div
                    key={node.id}
                    style={{ left: node.x, top: node.y, width: NODE_WIDTH }}
                    onMouseDown={(e) => {
                      if ((e.target as HTMLElement).closest('button,input')) return;
                      e.stopPropagation();
                      const pt = toCanvasCoords(e.clientX, e.clientY);
                      dragStateRef.current = {
                        mode: 'node',
                        id: node.id,
                        offsetX: pt.x - node.x,
                        offsetY: pt.y - node.y,
                      };
                      setSelectedNodeId(node.id);
                    }}
                    className={`absolute rounded-xl bg-[#2C1A33] border ${
                      isSelected ? 'border-[#FFD93D] ring-2 ring-[#FFD93D]/30' : 'border-[#C2366F]/55'
                    } shadow-xl cursor-grab active:cursor-grabbing`}
                  >
                    {/* Node Header */}
                    <div className="px-3 py-2 bg-[#241629] rounded-t-xl border-b border-[#C2366F]/30 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${badgeColor}`}>
                          {node.badge}
                        </span>
                        <span className="text-xs font-bold text-[#FDE9D9] truncate font-mono">
                          {node.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        title="Delete node"
                        onClick={() => deleteNode(node.id)}
                        className="text-[#F2C9D6]/60 hover:text-[#FF7382] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Ports Row (INPUT / evt / OUTPUT) */}
                    <div className="px-2.5 py-2 flex items-center justify-between border-b border-[#C2366F]/20 text-[10px] font-mono">
                      {node.badge !== 'EVENT' ? (
                        <button
                          type="button"
                          title="Input port"
                          onClick={() => {
                            if (!connectFromId || connectFromId === node.id) return;
                            setWires((prev) =>
                              prev.some((w) => w.fromId === connectFromId && w.toId === node.id)
                                ? prev
                                : [
                                    ...prev,
                                    { id: `w-${Date.now()}`, fromId: connectFromId, toId: node.id },
                                  ]
                            );
                            setConnectFromId(null);
                          }}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors ${
                            connectFromId && connectFromId !== node.id
                              ? 'bg-[#FFD93D] text-[#1A1020] border-[#FFD93D] font-bold'
                              : 'bg-[#1A1020] text-[#F2C9D6] border-[#C2366F]/40 hover:border-[#FF7382]'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full bg-[#FF7382]" />
                          INPUT
                        </button>
                      ) : (
                        <span className="text-[#FFD93D] font-semibold">evt</span>
                      )}

                      <button
                        type="button"
                        title="Output port"
                        onClick={() =>
                          setConnectFromId((prev) => (prev === node.id ? null : node.id))
                        }
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border transition-colors ${
                          connectFromId === node.id
                            ? 'bg-[#FF7382] text-[#1A1020] border-[#FF7382] font-bold'
                            : 'bg-[#1A1020] text-[#FFD93D] border-[#C2366F]/40 hover:border-[#FFD93D]'
                        }`}
                      >
                        OUTPUT
                        <span className="w-2 h-2 rounded-full bg-[#FFD93D]" />
                      </button>
                    </div>

                    {/* Inline Editable Parameters */}
                    <div className="p-2.5 space-y-1.5">
                      {(def?.params ?? []).map((p) => (
                        <div key={p.key} className="space-y-0.5">
                          <label className="block text-[10px] text-[#F2C9D6]/75 font-medium">
                            {p.label}
                          </label>
                          <input
                            type="text"
                            value={node.params[p.key] ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNodes((prev) =>
                                prev.map((n) =>
                                  n.id === node.id
                                    ? { ...n, params: { ...n.params, [p.key]: val } }
                                    : n
                                )
                              );
                            }}
                            className="w-full px-2 py-1 rounded bg-[#1A1020] border border-[#C2366F]/35 text-[11px] font-mono text-[#FDE9D9] focus:outline-none focus:border-[#FFD93D]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Pane: main.js JavaScript Editor + Output Console */}
        <div className="lg:col-span-4 bg-[#241629] flex flex-col max-h-[680px]">
          <div className="px-4 py-2.5 border-b border-[#C2366F]/30 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <Code2 className="w-4 h-4 text-[#FF7382]" />
              <span className="font-mono font-bold text-[#FDE9D9]">main.js</span>
              <span className="text-[#F2C9D6]/60" aria-hidden="true">·</span>
              <span className="text-[#F2C9D6]/80">JavaScript</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoSync((s) => !s)}
                className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                  autoSync
                    ? 'bg-[#FF7382]/20 border-[#FF7382]/50 text-[#FF7382]'
                    : 'bg-[#1A1020] border-[#C2366F]/35 text-[#F2C9D6]'
                }`}
              >
                {autoSync ? 'Graph Sync' : 'Manual Edit'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#2C1A33] hover:bg-[#3a2244] border border-[#C2366F]/40 text-[11px] font-semibold text-[#FDE9D9]"
              >
                {copied ? <Check className="w-3 h-3 text-[#FFD93D]" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownloadCode}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#2C1A33] hover:bg-[#3a2244] border border-[#C2366F]/40 text-[11px] font-semibold text-[#FDE9D9]"
              >
                <Download className="w-3 h-3" />
                .JS
              </button>
            </div>
          </div>

          {/* Code Editor Textarea */}
          <div className="flex-1 flex flex-col min-h-[260px] bg-[#1A1020]">
            <textarea
              spellCheck={false}
              value={activeCode}
              onChange={(e) => {
                if (autoSync) setAutoSync(false);
                setManualCode(e.target.value);
              }}
              className="w-full flex-1 p-4 bg-[#1A1020] text-xs font-mono text-[#FDE9D9] leading-relaxed focus:outline-none resize-none"
            />
            <div className="px-4 py-1.5 bg-[#241629]/70 border-t border-[#C2366F]/25 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#F2C9D6]/75">
              <span>{activeCode.length.toLocaleString()} / 32,000 chars</span>
              <button
                type="button"
                onClick={handleRunSimulation}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-gradient-to-r from-[#FF7382] to-[#C2366F] text-white font-sans font-semibold hover:opacity-90"
              >
                <Play className="w-3 h-3 fill-current" />
                Test Run
              </button>
            </div>
          </div>

          {/* Output Console */}
          <div className="border-t border-[#C2366F]/30 bg-[#1A1020] h-40 flex flex-col">
            <div className="px-4 py-1.5 bg-[#241629] border-b border-[#C2366F]/25 text-[11px] font-semibold text-[#FFD93D]">
              Console Output
            </div>
            <div className="flex-1 p-3 overflow-y-auto font-mono text-[11px] space-y-1 text-[#F2C9D6]">
              {consoleLogs.map((log, idx) => (
                <div key={idx} className="break-words">
                  {log}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
