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
  | 'board_ref';

export type BlockBgColor =
  | 'none'
  | 'amber'
  | 'sky'
  | 'emerald'
  | 'rose'
  | 'violet'
  | 'slate'
  | 'lime';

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

export interface BlockProps {
  checked?: boolean;
  open?: boolean;
  linked?: boolean;
  collapsed?: boolean;
  bgColor?: BlockBgColor;
  body?: string;
  icon?: string;
  color?: 'amber' | 'sky' | 'emerald' | 'rose' | 'neutral';
  language?: string;
  mediaId?: string;
  width?: 'compact' | 'medium' | 'wide' | 'full';
  imageUrl?: string;
  caption?: string;
  view?: 'kanban' | 'list';
  rows?: string[][];
  hasHeader?: boolean;
  cols?: ColumnData[];
  bookmark?: BookmarkData;
  subpageId?: string;
  htmlMode?: 'preview' | 'code' | 'split';
  htmlHeight?: 'compact' | 'medium' | 'tall';
  formTitle?: string;
  formDescription?: string;
  formFields?: FormField[];
  formSubmissions?: FormSubmission[];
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
  | 'serif'
  | 'lora'
  | 'hand'
  | 'mono';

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
  workspaceFont: PageFontStyle;
}

export type AiProvider = 'gemini' | 'openrouter' | 'nvidia';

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

export interface AiMessage {
  id: string;
  chatId: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: AiProvider | null;
  modelId?: string | null;
  modelName?: string | null;
  latencyMs?: number | null;
  meta?: { fallbackTrail?: Array<{ model: string; error: string }> };
  createdAt: string;
}

export type CanvasColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'violet' | 'ink' | 'none';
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
  fontSize?: number;
  zIndex?: number;
  linkedHeadingId?: string | null;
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
  color: CanvasColor;
  strokeWidth?: number;
  label?: string;
}

export interface CanvasStroke {
  id: string;
  points: Array<[number, number]>;
  color: CanvasColor;
  width: number;
}

export interface PageCanvasData {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  strokes: CanvasStroke[];
  showDotGrid?: boolean;
  updatedAt?: string | null;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'planner' }
  | { view: 'vault' }
  | { view: 'page'; pageId: string };
