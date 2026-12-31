export type PlatformType =
  | 'x'
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'reddit'
  | 'vimeo'
  | 'loom'
  | 'twitch'
  | 'bluesky'
  | 'threads'
  | 'direct_video'
  | 'direct_audio'
  | 'direct_image'
  | 'upload'
  | 'web';

export type MediaStatus = 'inbox' | 'watching' | 'actionable' | 'reference' | 'archived';
export type ResolverMode = 'direct' | 'iframe' | 'card' | 'auto';

export interface MediaAsset {
  type: 'video' | 'gif' | 'image';
  url: string;
  proxyUrl?: string;
  thumbnailUrl?: string;
  width?: number | null;
  height?: number | null;
  durationSec?: number | null;
}

export interface MediaNote {
  id: string;
  timestampSec?: number | null;
  text: string;
  createdAt: string;
}

export interface MediaStats {
  likes?: number | null;
  retweets?: number | null;
  replies?: number | null;
  views?: number | null;
  bookmarks?: number | null;
  subreddit?: string;
  publishedAt?: string | null;
}

export interface QuotedPost {
  authorName: string;
  authorHandle: string;
  text: string;
  url: string;
  thumbnailUrl?: string;
}

export interface MediaItem {
  id: string;
  url: string;
  canonicalUrl: string;
  platform: PlatformType;
  title: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  textContent: string;
  thumbnailUrl: string;
  videoUrl: string;
  mediaUrls: MediaAsset[];
  embedUrl: string;
  embedId: string;
  aspectRatio: string;
  durationSec: number | null;
  stats: MediaStats;
  status: MediaStatus;
  collection: string;
  tags: string[];
  notes: MediaNote[];
  isFavorite: boolean;
  isLocalUpload: boolean;
  pageId: string | null;
  resolvedAt: string | null;
  resolverMode: ResolverMode;
  meta: {
    source?: string;
    hasVideo?: boolean;
    isGif?: boolean;
    isShort?: boolean;
    isClip?: boolean;
    isHls?: boolean;
    hasSeparateAudio?: boolean;
    startAt?: number;
    quotedPost?: QuotedPost | null;
    proxyVideoUrl?: string;
    proxyThumbUrl?: string;
    siteName?: string;
    favicon?: string;
    mime?: string;
    size?: number;
    originalName?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'todo'
  | 'bullet'
  | 'numbered'
  | 'toggle'
  | 'callout'
  | 'quote'
  | 'code'
  | 'divider'
  | 'embed'
  | 'image'
  | 'table'
  | 'columns'
  | 'toc'
  | 'bookmark'
  | 'subpage'
  | 'html'
  | 'form'
  | 'visual'
  | 'deck'
  | 'board_ref';

export type VisualType =
  | 'flowchart'
  | 'timeline'
  | 'mindmap'
  | 'comparison'
  | 'pyramid'
  | 'funnel'
  | 'quadrant'
  | 'cycle'
  | 'bar'
  | 'horizontal_bar'
  | 'line'
  | 'donut'
  | 'kpi_grid'
  | 'infographic'
  | 'swot'
  | 'roadmap'
  | 'radar'
  | 'venn'
  | 'process_chevron'
  | 'scorecard'
  | 'data_table';

export type VisualPalette =
  | 'amber'
  | 'midnight'
  | 'emerald'
  | 'sunset'
  | 'ocean'
  | 'crimson'
  | 'mono'
  | 'pastel'
  | 'light';

export interface VisualItem {
  id: string;
  label: string;
  detail?: string;
  value?: number;
  delta?: string;
  group?: string;
  quadrant?: 'tl' | 'tr' | 'bl' | 'br';
  icon?: string;
}

export interface VisualTableData {
  headers: string[];
  rows: string[][];
}

export interface VisualSpec {
  id: string;
  title: string;
  subtitle?: string;
  type: VisualType;
  palette: VisualPalette;
  axisLabels?: { x?: string; y?: string; top?: string; bottom?: string; left?: string; right?: string };
  unit?: string;
  items: VisualItem[];
  tableData?: VisualTableData;
}

export type SlideLayout =
  | 'title'
  | 'bullets'
  | 'two_column'
  | 'stats'
  | 'timeline'
  | 'table'
  | 'quote'
  | 'visual'
  | 'summary';

export type DeckThemeId =
  | 'dark_studio'
  | 'warm_editorial'
  | 'midnight_pitch'
  | 'clean_light'
  | 'emerald_exec'
  | 'sunset_creator';

export interface DeckSlide {
  id: string;
  layout: SlideLayout;
  title: string;
  subtitle?: string;
  kicker?: string;
  bullets?: string[];
  columns?: Array<{ heading: string; items: string[] }>;
  stats?: Array<{ label: string; value: string; delta?: string }>;
  table?: string[][];
  quote?: { text: string; author?: string };
  visual?: VisualSpec;
  speakerNotes?: string;
}

export interface DeckSpec {
  id: string;
  title: string;
  subtitle?: string;
  theme: DeckThemeId;
  audience?: string;
  slides: DeckSlide[];
}

export type AiArtifact =
  | { kind: 'visual'; data: VisualSpec }
  | { kind: 'deck'; data: DeckSpec };

export type BlockBgColor =
  | 'none'
  | 'amber'
  | 'sky'
  | 'emerald'
  | 'rose'
  | 'violet'
  | 'slate'
  | 'lime'
  | (string & {});

export interface FormField {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'email' | 'number' | 'select' | 'checkbox' | 'date';
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export interface FormSubmission {
  id: string;
  submittedAt: string;
  values: Record<string, string | boolean>;
}

export interface CommentReply {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface PageComment {
  id: string;
  pageId: string;
  blockId: string | null;
  author: string;
  content: string;
  resolved: boolean;
  replies: CommentReply[];
  createdAt: string;
  updatedAt: string;
}

export type ThemeId = 'dark' | 'light' | 'midnight' | 'forest' | 'sunset' | 'paper';

export interface BookmarkData {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  favicon?: string;
  image?: string;
}

export interface ColumnData {
  title?: string;
  text?: string;
}

export type TableColumnType = 'text' | 'number' | 'currency' | 'status' | 'date' | 'checkbox' | 'tag';
export type TableAggregation = 'none' | 'sum' | 'avg' | 'min' | 'max' | 'count';
export type TableViewMode = 'table' | 'board' | 'gallery';

export interface BlockProps {
  checked?: boolean;
  open?: boolean;
  linked?: boolean;
  collapsed?: boolean;
  bgColor?: BlockBgColor;
  body?: string;
  icon?: string;
  color?: 'amber' | 'sky' | 'emerald' | 'rose' | 'neutral';
  calloutStyle?: 'banner' | 'classic';
  calloutTitle?: string;
  calloutAccent?: string;
  calloutBg?: string;
  language?: string;
  codeTitle?: string;
  codeBg?: string;
  codeHeaderBg?: string;
  codeAccent?: string;
  codeTextColor?: string;
  mediaId?: string;
  width?: 'compact' | 'medium' | 'wide' | 'full';
  imageUrl?: string;
  caption?: string;
  view?: 'kanban' | 'list';
  rows?: string[][];
  hasHeader?: boolean;
  tableStyle?: 'editorial' | 'grid';
  tableHeaderBg?: string;
  tableHeaderText?: string;
  tableStripeBg?: string;
  tableAccent?: string;
  tableShowVertical?: boolean;
  tableDbMode?: boolean;
  tableViewMode?: TableViewMode;
  tableColumnTypes?: Record<string, TableColumnType>;
  tableAggregations?: Record<string, TableAggregation>;
  tableSortCol?: number | null;
  tableSortDir?: 'asc' | 'desc';
  tableFilter?: string;
  tableCurrencySymbol?: string;
  cellHeadings?: Record<string, 'h1' | 'h2' | 'h3' | 'h4'>;
  cellMono?: Record<string, boolean>;
  cols?: ColumnData[];
  bookmark?: BookmarkData;
  subpageId?: string;
  htmlMode?: 'preview' | 'code' | 'split';
  htmlHeight?: 'compact' | 'medium' | 'tall';
  formTitle?: string;
  formDescription?: string;
  formFields?: FormField[];
  formSubmissions?: FormSubmission[];
  visualData?: VisualSpec;
  deckData?: DeckSpec;
}

export interface PageBlock {
  id: string;
  pageId: string;
  type: BlockType;
  content: string;
  props: BlockProps;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export type PageFontStyle =
  | 'sans'
  | 'jakarta'
  | 'grotesk'
  | 'outfit'
  | 'dmsans'
  | 'poppins'
  | 'serif'
  | 'lora'
  | 'playfair'
  | 'merriweather'
  | 'hand'
  | 'dancing'
  | 'mono'
  | 'fira'
  | (string & {});

export interface PageMeta {
  id: string;
  parentId: string | null;
  title: string;
  icon: string;
  cover: string | null;
  isFavorite: boolean;
  isTrashed: boolean;
  sortOrder: number;
  fontStyle: PageFontStyle;
  fullWidth: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PageDetail extends PageMeta {
  blocks: PageBlock[];
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string[];
  dueDate: string | null;
  pageId: string | null;
  mediaId: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceSettings {
  theme: ThemeId;
  xPreferDirect: boolean;
  useMediaProxy: boolean;
  xEmbedTheme: 'dark' | 'light';
  autoConvertPaste: boolean;
  aiBubbleEnabled: boolean;
  aiSelectedModel: string;
  aiAutoFreeOnly: boolean;
  aiOpenAiBaseUrl?: string;
  aiOpenAiModel?: string;
  workspaceFont: PageFontStyle;
}

export type AiProvider = 'gemini' | 'openrouter' | 'nvidia' | 'openai';

export interface AiKeyStatus {
  provider: AiProvider;
  hasKey: boolean;
  maskedKey: string;
}

export interface AiModelInfo {
  id: string;
  provider: AiProvider;
  modelId: string;
  name: string;
  category: string;
  isFree: boolean;
  isChatCapable: boolean;
  isPreferred: boolean;
  contextLength: number | null;
  quota: { rpm?: number; tpm?: number | null; rpd?: number; label?: string } | null;
  meta: { zeroQuota?: boolean; promptPrice?: string | null; completionPrice?: string | null };
  fetchedAt: string;
  usageToday: {
    requests: number;
    failures: number;
    lastLatencyMs: number | null;
    lastError: string | null;
    cooldownUntil: string | null;
  };
}

export interface AiChatSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiAttachment {
  id: string;
  name: string;
  mime: string;
  kind: 'image' | 'pdf' | 'text';
  size: number;
  dataUrl?: string;
  textContent?: string;
  pageCount?: number;
}

export type AiWorkspaceAction =
  | {
      type: 'add_node';
      id?: string;
      nodeType?: CanvasNodeType;
      x?: number;
      y?: number;
      w?: number;
      h?: number;
      text?: string;
      color?: CanvasColor;
      fill?: boolean;
      dashed?: boolean;
      iconName?: string;
    }
  | {
      type: 'add_edge';
      fromId?: string;
      toId?: string;
      x1?: number;
      y1?: number;
      x2?: number;
      y2?: number;
      style?: CanvasEdge['style'];
      color?: CanvasColor;
      label?: string;
      arrowEnd?: boolean;
      arrowStart?: boolean;
    }
  | { type: 'clear_canvas' }
  | {
      type: 'add_blocks';
      blocks: Array<{
        type: BlockType;
        content?: string;
        props?: BlockProps;
      }>;
    }
  | {
      type: 'update_block';
      blockId: string;
      blockType?: BlockType;
      content?: string;
      props?: BlockProps;
    }
  | {
      type: 'replace_blocks';
      blocks: Array<{
        type: BlockType;
        content?: string;
        props?: BlockProps;
      }>;
    }
  | {
      type: 'create_task';
      title: string;
      description?: string;
      priority?: TaskPriority;
      status?: TaskStatus;
      dueDate?: string | null;
    };

export interface AiMessage {
  id: string;
  chatId: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: AiProvider | null;
  modelId?: string | null;
  modelName?: string | null;
  latencyMs?: number | null;
  meta?: {
    fallbackTrail?: Array<{ model: string; error: string }>;
    artifact?: AiArtifact;
    actions?: AiWorkspaceAction[];
    attachments?: Array<{ id: string; name: string; kind: AiAttachment['kind']; mime: string; size: number; dataUrl?: string }>;
  };
  createdAt: string;
}

export type CanvasColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'violet' | 'ink' | 'none' | (string & {});
export type PortSide = 'top' | 'right' | 'bottom' | 'left';
export type CanvasNodeType =
  | 'text'
  | 'sticky'
  | 'rect'
  | 'pill'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'parallelogram'
  | 'hexagon'
  | 'cylinder'
  | 'cloud'
  | 'star_shape'
  | 'pentagon'
  | 'callout_bubble'
  | 'frame'
  | 'icon'
  | 'image';

export interface CanvasNode {
  id: string;
  type: CanvasNodeType;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  iconName?: string;
  imageUrl?: string;
  color: CanvasColor;
  fill?: boolean;
  strokeWidth?: number;
  dashed?: boolean;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  cornerRadius?: number;
  fontSize?: number;
  fontWeight?: 'normal' | 'semibold' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  textColor?: string;
  locked?: boolean;
  zIndex?: number;
  linkedHeadingId?: string | null;
  headingOffsetY?: number | null;
}

export interface CanvasEdge {
  id: string;
  fromId?: string;
  fromSide?: PortSide;
  toId?: string;
  toSide?: PortSide;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  bendX?: number;
  bendY?: number;
  style: 'curved' | 'bendable' | 'straight' | 'elbow';
  arrowStart?: boolean;
  arrowEnd?: boolean;
  dashed?: boolean;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  color: CanvasColor;
  strokeWidth?: number;
  label?: string;
  linkedHeadingId?: string | null;
  headingOffsetY?: number | null;
}

export interface CanvasStroke {
  id: string;
  points: Array<[number, number]>;
  color: CanvasColor;
  width: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  zIndex?: number;
  linkedHeadingId?: string | null;
  headingOffsetY?: number | null;
}

export interface CanvasPathPoint {
  x: number;
  y: number;
  inX?: number;
  inY?: number;
  outX?: number;
  outY?: number;
}

export interface CanvasVectorPath {
  id: string;
  points: CanvasPathPoint[];
  closed?: boolean;
  color: CanvasColor;
  fill?: boolean;
  strokeWidth: number;
  dashed?: boolean;
  borderStyle?: 'solid' | 'dashed' | 'dotted';
  opacity?: number;
  zIndex?: number;
  linkedHeadingId?: string | null;
  headingOffsetY?: number | null;
}

export interface PageCanvasData {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  strokes: CanvasStroke[];
  paths?: CanvasVectorPath[];
  showDotGrid?: boolean;
  updatedAt?: string | null;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'planner' }
  | { view: 'vault' }
  | { view: 'page'; pageId: string };
