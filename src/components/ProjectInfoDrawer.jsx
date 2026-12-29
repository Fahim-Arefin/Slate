import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Bug,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  GripVertical,
  KeyRound,
  Link2,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Pin,
  PinOff,
  Plus,
  Search,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import CustomSelect from './CustomSelect';
import '../styles/project-info.css';

const CUSTOM_SECTION_SENTINEL = '__custom__';

const PROJECT_STATUS_OPTIONS = [
  { value: 'active', label: 'Active', meta: 'Running smoothly or in regular use' },
  { value: 'building', label: 'In Development', meta: 'Actively building features or shipping v1' },
  { value: 'maintenance', label: 'Maintenance / Bug Fix', meta: 'Fixing issues, patches, or updates' },
  { value: 'learning', label: 'Learning / Research', meta: 'Coursework, study notes, or exploration' },
  { value: 'on_hold', label: 'On Hold', meta: 'Paused or waiting on dependencies' },
  { value: 'completed', label: 'Completed', meta: 'Finished, shipped, or archived reference' },
];

const PROJECT_STATUS_LABEL = Object.fromEntries(
  PROJECT_STATUS_OPTIONS.map((opt) => [opt.value, opt.label]),
);

const ITEM_TYPE_ORDER = [
  'link',
  'credential',
  'kv',
  'command',
  'contact',
  'debug',
  'note',
];

const ITEM_TYPE_META = {
  link: {
    label: 'Website / Link',
    shortLabel: 'Link',
    meta: 'Live/staging URL, Git repo, course portal, Figma, docs',
    icon: Link2,
    defaultSection: 'Links & Resources',
    titlePlaceholder: 'e.g. Production App, GitHub Repo, FDE Course Portal',
    valueLabel: 'URL',
    valuePlaceholder: 'https://…',
    notePlaceholder: 'e.g. Main branch deploys here, or SSO required',
  },
  credential: {
    label: 'Login / Credential',
    shortLabel: 'Credential',
    meta: 'Username/ID & masked password or API key (Private by default)',
    icon: KeyRound,
    defaultSection: 'Access & Logins',
    titlePlaceholder: 'e.g. Admin Login, Staging Test User, API Key',
    valueLabel: 'Username / Email / ID',
    valuePlaceholder: 'admin@example.com or account ID',
    notePlaceholder: 'e.g. Login via Google SSO, rotate monthly',
  },
  kv: {
    label: 'Env / Config',
    shortLabel: 'Config',
    meta: '.env variable, port, course code, version, or setting',
    icon: SlidersHorizontal,
    defaultSection: 'Environments & Config',
    titlePlaceholder: 'e.g. VITE_API_URL, DEV_PORT, COURSE_CODE',
    valueLabel: 'Value',
    valuePlaceholder: 'https://api.example.com or 5173',
    notePlaceholder: 'e.g. Copy into local .env file',
  },
  command: {
    label: 'Command / Script',
    shortLabel: 'Command',
    meta: 'Build, dev, deploy, test, migration, or CLI snippet',
    icon: Terminal,
    defaultSection: 'Development & Build',
    titlePlaceholder: 'e.g. Start Local Dev, Build Production, Run Migrations',
    valueLabel: 'Command / Snippet',
    valuePlaceholder: 'npm run dev',
    notePlaceholder: 'e.g. Run from project root before deploying',
  },
  contact: {
    label: 'Contact / Channel',
    shortLabel: 'Contact',
    meta: 'Support email, client contact, phone, Slack/Chat/Discord',
    icon: MessageSquare,
    defaultSection: 'Contacts & Channels',
    titlePlaceholder: 'e.g. Support Email, Client Lead, Team Chat Room',
    valueLabel: 'Email, Phone, Handle, or URL',
    valuePlaceholder: 'support@example.com, +1…, or https://…',
    notePlaceholder: 'e.g. Best for urgent production issues',
  },
  debug: {
    label: 'Bug / Triage Info',
    shortLabel: 'Debug',
    meta: 'Known issue, repro steps, error log link, or test env info',
    icon: Bug,
    defaultSection: 'Bug Fixes & QA',
    titlePlaceholder: 'e.g. Sentry Dashboard, Known Safari Bug, Test Account Steps',
    valueLabel: 'Details or Log URL',
    valuePlaceholder: 'Paste repro steps, error note, or monitoring URL…',
    notePlaceholder: 'e.g. Happens only on first load without cache',
  },
  note: {
    label: 'Note / Guide',
    shortLabel: 'Note',
    meta: 'Guidelines, roadmap, architecture notes, announcements',
    icon: FileText,
    defaultSection: 'General',
    titlePlaceholder: 'e.g. Release Checklist, Team Guidelines, Architecture Overview',
    valueLabel: 'Note / Details',
    valuePlaceholder: 'Write global instructions, decisions, or pinned announcements…',
    notePlaceholder: 'e.g. Updated after v2 launch',
  },
};

const PRESET_SECTIONS = [
  'General',
  'Links & Resources',
  'Development & Build',
  'Environments & Config',
  'Bug Fixes & QA',
  'Access & Logins',
  'Contacts & Channels',
  'Learning & Notes',
];

const STARTER_CARDS = [
  {
    itemType: 'link',
    section: 'Links & Resources',
    title: 'App / Course Link',
    desc: 'Live site, repo, Figma, or portal',
  },
  {
    itemType: 'credential',
    section: 'Access & Logins',
    title: 'Login / API Key',
    desc: 'Masked & private by default',
  },
  {
    itemType: 'kv',
    section: 'Environments & Config',
    title: 'Env / Config Var',
    desc: '.env keys, ports, codes, settings',
  },
  {
    itemType: 'command',
    section: 'Development & Build',
    title: 'Dev / Build Command',
    desc: 'CLI snippets for local & deploy',
  },
  {
    itemType: 'contact',
    section: 'Contacts & Channels',
    title: 'Contact / Support',
    desc: 'Emails, phones, chat channels',
  },
  {
    itemType: 'debug',
    section: 'Bug Fixes & QA',
    title: 'Bug / Triage Info',
    desc: 'Known issues, logs, repro steps',
  },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s().-]{7,}$/;
const URL_REGEX = /^(https?:\/\/|www\.)\S+$/i;

function normalizeHref(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

function formatEnvLine(title, value) {
  const rawKey = String(title || '').trim();
  const safeKey = /^[A-Z0-9_.-]+$/i.test(rawKey)
    ? rawKey
    : rawKey.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `${safeKey || 'KEY'}=${String(value ?? '')}`;
}

function createEmptyForm(defaultType = 'link', defaultSection = '') {
  const meta = ITEM_TYPE_META[defaultType] || ITEM_TYPE_META.link;
  return {
    id: null,
    itemType: defaultType,
    category: defaultSection || meta.defaultSection || 'General',
    title: '',
    value: '',
    secretValue: '',
    extraNote: '',
    isShared: defaultType !== 'credential',
    isPinned: false,
  };
}

function isReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function buildOrderedIdsForGroupMove(pinnedList, sectionEntries, groupKey, nextGroupItems) {
  const ordered = [];
  if (groupKey === '__pinned__') {
    for (const item of nextGroupItems) ordered.push(item.id);
  } else {
    for (const item of pinnedList) ordered.push(item.id);
  }

  for (const [secName, secItems] of sectionEntries) {
    const source = groupKey === `section:${secName}` ? nextGroupItems : secItems;
    for (const item of source) ordered.push(item.id);
  }
  return ordered;
}

function buildOrderedIdsForSectionMove(pinnedList, sectionEntries, fromIndex, toIndex) {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= sectionEntries.length ||
    toIndex >= sectionEntries.length ||
    fromIndex === toIndex
  ) {
    return null;
  }
  const nextSections = [...sectionEntries];
  const [moved] = nextSections.splice(fromIndex, 1);
  nextSections.splice(toIndex, 0, moved);

  const ordered = [];
  for (const item of pinnedList) ordered.push(item.id);
  for (const [, secItems] of nextSections) {
    for (const item of secItems) ordered.push(item.id);
  }
  return ordered;
}

export default function ProjectInfoDrawer({
  isOpen,
  project,
  isOwner = true,
  items = [],
  loading = false,
  onClose,
  onUpdateSummary,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
  onReorderItems,
}) {
  const scrollBodyRef = useRef(null);
  const backdropPointerDownRef = useRef(false);
  const copyTimerRef = useRef(null);
  const announceTimerRef = useRef(null);
  const customSectionInputRef = useRef(null);
  const listRefs = useRef(new Map());
  const cardRefs = useRef(new Map());
  const handleRefs = useRef(new Map());
  const dragStateRef = useRef(null);
  const scrollRafRef = useRef(null);
  const suppressGrabBlurRef = useRef(false);

  const titleId = useId();
  const statusSelectId = useId();
  const descInputId = useId();
  const typeSelectId = useId();
  const sectionSelectId = useId();
  const customSectionId = useId();
  const itemTitleId = useId();
  const itemValueId = useId();
  const itemSecretId = useId();
  const itemNoteId = useId();

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all'); // all | ITEM_TYPE_ORDER
  const [sectionFilter, setSectionFilter] = useState('all');

  // Project Summary inline edit
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryStatus, setSummaryStatus] = useState('active');
  const [summaryDesc, setSummaryDesc] = useState('');
  const [summaryBusy, setSummaryBusy] = useState(false);

  // Add / Edit Item form
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(() => createEmptyForm('link'));
  const [isCustomSection, setIsCustomSection] = useState(false);
  const [customSectionText, setCustomSectionText] = useState('');
  const [sectionTouched, setSectionTouched] = useState(false);
  const [visibilityTouched, setVisibilityTouched] = useState(false);
  const [showFormSecret, setShowFormSecret] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState('');

  // Per-item UI state
  const [revealedIds, setRevealedIds] = useState(() => new Set());
  const [copiedKey, setCopiedKey] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyItemId, setBusyItemId] = useState(null);

  // Reorder UI state
  const [isPointerDragging, setIsPointerDragging] = useState(false);
  const [draggedId, setDraggedId] = useState(null);
  const [grabbedState, setGrabbedState] = useState(null); // { id, groupKey, originalOrderIds }
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const announce = useCallback((message) => {
    if (announceTimerRef.current) window.clearTimeout(announceTimerRef.current);
    setLiveAnnouncement('');
    announceTimerRef.current = window.setTimeout(() => {
      setLiveAnnouncement(message);
    }, 60);
  }, []);

  // Reset transient state when drawer closes
  useEffect(() => {
    if (!isOpen) {
      setRevealedIds(new Set());
      setFormOpen(false);
      setEditingSummary(false);
      setConfirmDeleteId(null);
      setFormError('');
      setShowFormSecret(false);
      setIsCustomSection(false);
      setCustomSectionText('');
      setGrabbedState(null);
      return;
    }
    setSummaryStatus(project?.projectStatus || 'active');
    setSummaryDesc(project?.description || '');
  }, [isOpen, project?.id, project?.projectStatus, project?.description]);

  // Reset filters when switching project
  useEffect(() => {
    setSearchQuery('');
    setPinnedOnly(false);
    setTypeFilter('all');
    setSectionFilter('all');
    setRevealedIds(new Set());
    setFormOpen(false);
    setEditingSummary(false);
    setConfirmDeleteId(null);
    setIsCustomSection(false);
    setCustomSectionText('');
    setGrabbedState(null);
  }, [project?.id]);

  // Focus custom section input when toggled on
  useEffect(() => {
    if (formOpen && isCustomSection) {
      window.requestAnimationFrame(() => {
        customSectionInputRef.current?.focus();
      });
    }
  }, [formOpen, isCustomSection]);

  // Clean up timers and RAF on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (announceTimerRef.current) window.clearTimeout(announceTimerRef.current);
      if (scrollRafRef.current) window.cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  // All pinned & regular items ordered by current sortOrder
  const allPinnedItems = useMemo(
    () => items.filter((item) => item.isPinned),
    [items],
  );

  const allSectionEntries = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (item.isPinned) continue;
      const cat = (item.category || 'General').trim() || 'General';
      if (!map.has(cat)) {
        map.set(cat, { items: [], minOrder: item.sortOrder ?? 0 });
      }
      const entry = map.get(cat);
      entry.items.push(item);
      entry.minOrder = Math.min(entry.minOrder, item.sortOrder ?? 0);
    }
    return [...map.entries()]
      .sort((a, b) => {
        if (a[1].minOrder !== b[1].minOrder) return a[1].minOrder - b[1].minOrder;
        return a[0].localeCompare(b[0]);
      })
      .map(([name, entry]) => [name, entry.items]);
  }, [items]);

  // Existing sections for filter dropdown
  const existingSections = useMemo(() => {
    const countsMap = new Map();
    for (const item of items) {
      const cat = (item.category || 'General').trim() || 'General';
      countsMap.set(cat, (countsMap.get(cat) || 0) + 1);
    }
    const sectionOrder = new Map(allSectionEntries.map(([name], idx) => [name, idx]));
    return [...countsMap.entries()].sort((a, b) => {
      const idxA = sectionOrder.has(a[0]) ? sectionOrder.get(a[0]) : 9999;
      const idxB = sectionOrder.has(b[0]) ? sectionOrder.get(b[0]) : 9999;
      if (idxA !== idxB) return idxA - idxB;
      return a[0].localeCompare(b[0]);
    });
  }, [items, allSectionEntries]);

  // Section dropdown options in composer (Presets + custom existing + "+ Create new section…")
  const composerSectionOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const preset of PRESET_SECTIONS) {
      seen.add(preset);
      list.push({ value: preset, label: preset });
    }
    for (const [existing] of existingSections) {
      if (!seen.has(existing)) {
        seen.add(existing);
        list.push({ value: existing, label: existing, meta: 'Custom section' });
      }
    }
    list.push({
      value: CUSTOM_SECTION_SENTINEL,
      label: 'Create new section…',
      meta: 'Name your own group',
      icon: <FolderPlus size={14} />,
      dividerBefore: true,
    });
    return list;
  }, [existingSections]);

  // Type counts
  const counts = useMemo(() => {
    const next = {
      all: items.length,
      pinned: 0,
      link: 0,
      credential: 0,
      kv: 0,
      command: 0,
      contact: 0,
      debug: 0,
      note: 0,
    };
    for (const item of items) {
      if (item.isPinned) next.pinned += 1;
      if (Object.prototype.hasOwnProperty.call(next, item.itemType)) {
        next[item.itemType] += 1;
      }
    }
    return next;
  }, [items]);

  // Type selector options for the Add / Edit composer
  const composerTypeOptions = useMemo(
    () =>
      ITEM_TYPE_ORDER.map((typeKey) => {
        const meta = ITEM_TYPE_META[typeKey];
        const Icon = meta.icon;
        return {
          value: typeKey,
          label: meta.label,
          meta: meta.meta,
          icon: <Icon size={15} />,
        };
      }),
    [],
  );

  // Type filter dropdown options
  const filterTypeOptions = useMemo(() => {
    const opts = [
      { value: 'all', label: `All Types (${counts.all})` },
    ];
    for (const typeKey of ITEM_TYPE_ORDER) {
      const meta = ITEM_TYPE_META[typeKey];
      const Icon = meta.icon;
      opts.push({
        value: typeKey,
        label: counts[typeKey] > 0 ? `${meta.label} (${counts[typeKey]})` : meta.label,
        icon: <Icon size={14} />,
      });
    }
    return opts;
  }, [counts]);

  // Section filter dropdown options
  const filterSectionOptions = useMemo(() => {
    const opts = [{ value: 'all', label: `All Sections (${items.length})` }];
    for (const [secName, secCount] of existingSections) {
      opts.push({
        value: secName,
        label: `${secName} (${secCount})`,
      });
    }
    return opts;
  }, [existingSections, items.length]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    pinnedOnly ||
    typeFilter !== 'all' ||
    sectionFilter !== 'all';

  const canReorder = isOwner && !hasActiveFilters && items.length > 1;

  // Filtered view
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (pinnedOnly && !item.isPinned) return false;
      if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;
      const cat = (item.category || 'General').trim() || 'General';
      if (sectionFilter !== 'all' && cat !== sectionFilter) return false;
      if (!q) return true;
      const typeLabel = ITEM_TYPE_META[item.itemType]?.label?.toLowerCase() || '';
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.value || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q) ||
        typeLabel.includes(q) ||
        (item.extraNote || '').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, pinnedOnly, typeFilter, sectionFilter]);

  const displayedPinnedItems = useMemo(
    () => (hasActiveFilters ? filteredItems.filter((item) => item.isPinned) : allPinnedItems),
    [hasActiveFilters, filteredItems, allPinnedItems],
  );

  const displayedSectionEntries = useMemo(() => {
    if (!hasActiveFilters) return allSectionEntries;
    const map = new Map();
    for (const item of filteredItems) {
      if (item.isPinned) continue;
      const cat = (item.category || 'General').trim() || 'General';
      if (!map.has(cat)) {
        map.set(cat, { items: [], minOrder: item.sortOrder ?? 0 });
      }
      const entry = map.get(cat);
      entry.items.push(item);
      entry.minOrder = Math.min(entry.minOrder, item.sortOrder ?? 0);
    }
    return [...map.entries()]
      .sort((a, b) => {
        if (a[1].minOrder !== b[1].minOrder) return a[1].minOrder - b[1].minOrder;
        return a[0].localeCompare(b[0]);
      })
      .map(([name, entry]) => [name, entry.items]);
  }, [hasActiveFilters, filteredItems, allSectionEntries]);

  // Clear pointer drag visuals and listeners
  const clearPointerDrag = useCallback(() => {
    const state = dragStateRef.current;
    if (scrollRafRef.current) {
      window.cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
    if (state) {
      if (state.listEl) {
        state.listEl.removeAttribute('data-drop');
        state.listEl.style.removeProperty('--drop-x');
        state.listEl.style.removeProperty('--drop-y');
        state.listEl.style.removeProperty('--drop-w');
      }
      if (state.cardEl) {
        state.cardEl.style.translate = '';
        state.cardEl.classList.remove('is-dragging');
      }
      try {
        if (state.handleEl?.hasPointerCapture?.(state.pointerId)) {
          state.handleEl.releasePointerCapture(state.pointerId);
        }
      } catch {
        // Ignore if capture already released
      }
    }
    dragStateRef.current = null;
    setIsPointerDragging(false);
    setDraggedId(null);
  }, []);

  // Update drop indicator position from pointerY
  const updateDropMarker = useCallback((clientY) => {
    const state = dragStateRef.current;
    if (!state || !state.listEl || !state.cardEl) return;

    const { listEl, cardEl, startClientY, startScrollTop, groupItems, itemId } = state;
    const scroller = scrollBodyRef.current;
    const scrollDelta = scroller ? scroller.scrollTop - startScrollTop : 0;

    // Move lifted card smoothly with pointer
    const translateY = clientY - startClientY + scrollDelta;
    cardEl.style.translate = `0px ${translateY}px`;

    // Find insertion index using sibling layout midpoints
    const listRect = listEl.getBoundingClientRect();
    const pointerInListY = clientY - listRect.top + listEl.scrollTop;

    const siblings = groupItems.map((it) => ({
      id: it.id,
      el: cardRefs.current.get(it.id),
    }));

    const sourceIndex = siblings.findIndex((s) => s.id === itemId);
    let insertIndex = siblings.length;
    for (let i = 0; i < siblings.length; i += 1) {
      const sibEl = siblings[i].el;
      if (!sibEl) continue;
      const midpoint = sibEl.offsetTop + sibEl.offsetHeight / 2;
      if (pointerInListY < midpoint) {
        insertIndex = i;
        break;
      }
    }

    state.insertIndex = insertIndex;

    // Hide marker on no-op drops
    if (insertIndex === sourceIndex || insertIndex === sourceIndex + 1) {
      listEl.removeAttribute('data-drop');
      return;
    }

    // Place marker centered in gap between neighboring cards
    let markerY = listRect.top;
    if (insertIndex === 0) {
      const firstRect = siblings[0]?.el?.getBoundingClientRect();
      markerY = firstRect ? firstRect.top - 5 : listRect.top;
    } else if (insertIndex >= siblings.length) {
      const lastRect = siblings[siblings.length - 1]?.el?.getBoundingClientRect();
      markerY = lastRect ? lastRect.bottom + 5 : listRect.bottom;
    } else {
      const prevRect = siblings[insertIndex - 1]?.el?.getBoundingClientRect();
      const nextRect = siblings[insertIndex]?.el?.getBoundingClientRect();
      if (prevRect && nextRect) {
        markerY = (prevRect.bottom + nextRect.top) / 2;
      }
    }

    listEl.setAttribute('data-drop', '');
    listEl.style.setProperty('--drop-x', `${Math.round(listRect.left)}px`);
    listEl.style.setProperty('--drop-y', `${Math.round(markerY)}px`);
    listEl.style.setProperty('--drop-w', `${Math.round(listRect.width)}px`);
  }, []);

  // Auto-scroll loop during pointer drag
  const startAutoScrollLoop = useCallback(() => {
    if (scrollRafRef.current) return;
    let lastTime = performance.now();

    const step = (now) => {
      const state = dragStateRef.current;
      const scroller = scrollBodyRef.current;
      if (!state || !scroller) {
        scrollRafRef.current = null;
        return;
      }
      const dt = Math.min(32, now - lastTime) / 1000;
      lastTime = now;

      const rect = scroller.getBoundingClientRect();
      const edgeSize = Math.min(72, rect.height / 3);
      let speed = 0;

      if (state.lastClientY < rect.top + edgeSize) {
        const dist = Math.min(edgeSize + 40, rect.top + edgeSize - state.lastClientY);
        speed = -Math.round((dist / edgeSize) * 420);
      } else if (state.lastClientY > rect.bottom - edgeSize) {
        const dist = Math.min(edgeSize + 40, state.lastClientY - (rect.bottom - edgeSize));
        speed = Math.round((dist / edgeSize) * 420);
      }

      if (speed !== 0) {
        const prevTop = scroller.scrollTop;
        scroller.scrollTop += speed * dt;
        if (scroller.scrollTop !== prevTop) {
          updateDropMarker(state.lastClientY);
        }
      }

      scrollRafRef.current = window.requestAnimationFrame(step);
    };

    scrollRafRef.current = window.requestAnimationFrame(step);
  }, [updateDropMarker]);

  const handlePointerDragStart = (event, item, groupKey, groupItems) => {
    if (!canReorder || event.button !== 0 || groupItems.length < 2) return;
    // Ignore secondary pointers
    if (dragStateRef.current) return;

    const handleEl = event.currentTarget;
    const cardEl = cardRefs.current.get(item.id);
    const listEl = listRefs.current.get(groupKey);
    if (!cardEl || !listEl) return;

    event.preventDefault();
    setConfirmDeleteId(null);
    setGrabbedState(null);

    try {
      handleEl.setPointerCapture(event.pointerId);
    } catch {
      // Fallback: continue without capture
    }

    const scroller = scrollBodyRef.current;
    dragStateRef.current = {
      pointerId: event.pointerId,
      itemId: item.id,
      itemTitle: item.title,
      groupKey,
      groupItems,
      handleEl,
      cardEl,
      listEl,
      startClientY: event.clientY,
      lastClientY: event.clientY,
      startScrollTop: scroller ? scroller.scrollTop : 0,
      insertIndex: groupItems.findIndex((it) => it.id === item.id),
    };

    cardEl.classList.add('is-dragging');
    setIsPointerDragging(true);
    setDraggedId(item.id);
    updateDropMarker(event.clientY);
    startAutoScrollLoop();
  };

  // Document-level pointer listeners for active drag
  useEffect(() => {
    if (!isPointerDragging) return undefined;

    const onPointerMove = (event) => {
      const state = dragStateRef.current;
      if (!state || event.pointerId !== state.pointerId) return;
      state.lastClientY = event.clientY;
      updateDropMarker(event.clientY);
    };

    const onPointerUp = (event) => {
      const state = dragStateRef.current;
      if (!state || event.pointerId !== state.pointerId) return;

      const { itemId, itemTitle, groupKey, groupItems, insertIndex } = state;
      const sourceIndex = groupItems.findIndex((it) => it.id === itemId);
      let targetIndex = insertIndex;
      if (targetIndex > sourceIndex) targetIndex -= 1;

      clearPointerDrag();

      if (
        sourceIndex === -1 ||
        targetIndex < 0 ||
        targetIndex >= groupItems.length ||
        targetIndex === sourceIndex
      ) {
        return;
      }

      const nextGroupItems = [...groupItems];
      const [moved] = nextGroupItems.splice(sourceIndex, 1);
      nextGroupItems.splice(targetIndex, 0, moved);

      const orderedIds = buildOrderedIdsForGroupMove(
        allPinnedItems,
        allSectionEntries,
        groupKey,
        nextGroupItems,
      );
      onReorderItems?.(orderedIds);
      announce(`Moved "${itemTitle}" to position ${targetIndex + 1} of ${groupItems.length}.`);
    };

    const onPointerCancel = (event) => {
      const state = dragStateRef.current;
      if (!state || event.pointerId !== state.pointerId) return;
      const cancelledTitle = state.itemTitle;
      clearPointerDrag();
      announce(`Cancelled reordering "${cancelledTitle}".`);
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerCancel);

    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [
    isPointerDragging,
    updateDropMarker,
    clearPointerDrag,
    allPinnedItems,
    allSectionEntries,
    onReorderItems,
    announce,
  ]);

  // Escape key cancels drag -> grabbed keyboard reorder -> closes form -> closes summary -> closes drawer
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (dragStateRef.current) {
        event.preventDefault();
        const title = dragStateRef.current.itemTitle;
        clearPointerDrag();
        announce(`Cancelled reordering "${title}".`);
        return;
      }
      if (grabbedState) {
        event.preventDefault();
        const originalIds = grabbedState.originalOrderIds;
        const id = grabbedState.id;
        setGrabbedState(null);
        if (originalIds?.length) {
          onReorderItems?.(originalIds);
        }
        announce('Reorder cancelled. Item restored to original position.');
        window.requestAnimationFrame(() => {
          handleRefs.current.get(id)?.focus({ preventScroll: true });
        });
        return;
      }
      event.preventDefault();
      if (formOpen) {
        setFormOpen(false);
        setFormError('');
        setIsCustomSection(false);
        return;
      }
      if (editingSummary) {
        setEditingSummary(false);
        return;
      }
      onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, formOpen, editingSummary, grabbedState, onClose, clearPointerDrag, onReorderItems, announce]);

  // Keyboard grab–move–drop on drag handle
  const handleDragHandleKeyDown = (event, item, groupKey, groupItems) => {
    if (!canReorder || groupItems.length < 2) return;
    const isGrabbedHere = grabbedState?.id === item.id;

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (isGrabbedHere) {
        setGrabbedState(null);
        const pos = groupItems.findIndex((it) => it.id === item.id) + 1;
        announce(`Dropped "${item.title}" at position ${pos} of ${groupItems.length}.`);
      } else {
        const originalOrderIds = buildOrderedIdsForGroupMove(
          allPinnedItems,
          allSectionEntries,
          groupKey,
          groupItems,
        );
        setGrabbedState({ id: item.id, groupKey, originalOrderIds });
        const pos = groupItems.findIndex((it) => it.id === item.id) + 1;
        announce(
          `Grabbed "${item.title}" at position ${pos} of ${groupItems.length}. Use Arrow Up and Arrow Down to move, Space or Enter to drop, Escape to cancel.`,
        );
      }
      return;
    }

    if (!isGrabbedHere) return;

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      const currentIdx = groupItems.findIndex((it) => it.id === item.id);
      const nextIdx = event.key === 'ArrowUp' ? currentIdx - 1 : currentIdx + 1;
      if (nextIdx < 0 || nextIdx >= groupItems.length) return;

      const nextGroupItems = [...groupItems];
      const [moved] = nextGroupItems.splice(currentIdx, 1);
      nextGroupItems.splice(nextIdx, 0, moved);

      const orderedIds = buildOrderedIdsForGroupMove(
        allPinnedItems,
        allSectionEntries,
        groupKey,
        nextGroupItems,
      );

      suppressGrabBlurRef.current = true;
      onReorderItems?.(orderedIds);
      announce(`Moved "${item.title}" to position ${nextIdx + 1} of ${groupItems.length}.`);

      window.requestAnimationFrame(() => {
        const cardEl = cardRefs.current.get(item.id);
        cardEl?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        handleRefs.current.get(item.id)?.focus({ preventScroll: true });
        suppressGrabBlurRef.current = false;
      });
    }
  };

  const handleMoveSection = (sectionIndex, direction) => {
    if (!canReorder) return;
    const targetIndex = sectionIndex + direction;
    const orderedIds = buildOrderedIdsForSectionMove(
      allPinnedItems,
      allSectionEntries,
      sectionIndex,
      targetIndex,
    );
    if (!orderedIds) return;
    const [secName] = allSectionEntries[sectionIndex];
    onReorderItems?.(orderedIds);
    announce(
      `Moved section "${secName}" ${direction < 0 ? 'up' : 'down'} to position ${targetIndex + 1} of ${allSectionEntries.length}.`,
    );
  };

  const handleCopy = async (text, key) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(''), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const toggleReveal = (id) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleStartAdd = (presetType = 'link', presetSection = '') => {
    const type = ITEM_TYPE_ORDER.includes(presetType) ? presetType : 'link';
    const nextForm = createEmptyForm(type, presetSection);
    setForm(nextForm);
    setIsCustomSection(false);
    setCustomSectionText('');
    setSectionTouched(Boolean(presetSection));
    setVisibilityTouched(false);
    setShowFormSecret(false);
    setFormError('');
    setFormOpen(true);
    setConfirmDeleteId(null);
    setGrabbedState(null);
    window.requestAnimationFrame(() => {
      scrollBodyRef.current?.scrollTo({
        top: 0,
        behavior: isReducedMotion() ? 'auto' : 'smooth',
      });
    });
  };

  const handleStartEdit = (item) => {
    const existingCat = (item.category || 'General').trim() || 'General';
    setForm({
      id: item.id,
      itemType: ITEM_TYPE_ORDER.includes(item.itemType) ? item.itemType : 'kv',
      category: existingCat,
      title: item.title || '',
      value: item.value || '',
      secretValue: item.secretValue || '',
      extraNote: item.extraNote || '',
      isShared: Boolean(item.isShared),
      isPinned: Boolean(item.isPinned),
    });
    setIsCustomSection(false);
    setCustomSectionText('');
    setSectionTouched(true);
    setVisibilityTouched(true);
    setShowFormSecret(false);
    setFormError('');
    setFormOpen(true);
    setConfirmDeleteId(null);
    setGrabbedState(null);
    window.requestAnimationFrame(() => {
      scrollBodyRef.current?.scrollTo({
        top: 0,
        behavior: isReducedMotion() ? 'auto' : 'smooth',
      });
    });
  };

  const handleSelectFormType = (nextType) => {
    const nextMeta = ITEM_TYPE_META[nextType] || ITEM_TYPE_META.note;
    setForm((prev) => ({
      ...prev,
      itemType: nextType,
      category: !prev.id && !sectionTouched && !isCustomSection ? nextMeta.defaultSection : prev.category,
      isShared: !prev.id && !visibilityTouched ? nextType !== 'credential' : prev.isShared,
    }));
  };

  const handleSelectSection = (val) => {
    if (val === CUSTOM_SECTION_SENTINEL) {
      setIsCustomSection(true);
      setCustomSectionText('');
      setSectionTouched(true);
      return;
    }
    setIsCustomSection(false);
    setSectionTouched(true);
    setForm((prev) => ({ ...prev, category: val }));
  };

  const handleSubmitForm = async (event) => {
    event.preventDefault();
    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      setFormError('Please enter a title or label.');
      return;
    }
    const resolvedCategory = isCustomSection
      ? customSectionText.trim().slice(0, 40)
      : (form.category || 'General').trim();
    if (isCustomSection && !resolvedCategory) {
      setFormError('Please enter a name for the new section, or pick an existing one.');
      customSectionInputRef.current?.focus();
      return;
    }

    setFormBusy(true);
    setFormError('');
    try {
      const payload = {
        itemType: form.itemType,
        category: resolvedCategory || 'General',
        title: cleanTitle,
        value: form.value,
        secretValue: form.itemType === 'credential' ? form.secretValue : '',
        extraNote: form.extraNote.trim(),
        isShared: form.isShared,
        isPinned: form.isPinned,
      };
      if (form.id) {
        await onUpdateItem?.(form.id, payload);
      } else {
        await onCreateItem?.(payload);
      }
      setFormOpen(false);
      setIsCustomSection(false);
      setCustomSectionText('');
      setForm(createEmptyForm('link'));
    } catch (err) {
      setFormError(err?.message || 'Could not save item.');
    } finally {
      setFormBusy(false);
    }
  };

  const handleSaveSummary = async (event) => {
    event.preventDefault();
    setSummaryBusy(true);
    try {
      await onUpdateSummary?.({
        description: summaryDesc.trim(),
        projectStatus: summaryStatus,
      });
      setEditingSummary(false);
    } catch {
      // Error toast handled by parent
    } finally {
      setSummaryBusy(false);
    }
  };

  const handleTogglePin = async (item) => {
    setBusyItemId(item.id);
    try {
      await onUpdateItem?.(item.id, { isPinned: !item.isPinned });
    } finally {
      setBusyItemId(null);
    }
  };

  const handleConfirmDelete = async (id) => {
    setBusyItemId(id);
    try {
      await onDeleteItem?.(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyItemId(null);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setPinnedOnly(false);
    setTypeFilter('all');
    setSectionFilter('all');
  };

  if (!isOpen || !project) return null;

  const activeTypeMeta = ITEM_TYPE_META[form.itemType] || ITEM_TYPE_META.note;
  const currentStatus = project.projectStatus || 'active';

  const renderCard = (item, groupKey, groupItems) => {
    const meta = ITEM_TYPE_META[item.itemType] || ITEM_TYPE_META.note;
    const TypeIcon = meta.icon;
    const isRevealed = revealedIds.has(item.id);
    const isConfirmingDelete = confirmDeleteId === item.id;
    const isBusy = busyItemId === item.id;
    const isGrabbed = grabbedState?.id === item.id;
    const isDraggingThis = draggedId === item.id;
    const rawVal = (item.value || '').trim();
    const isEmailValue = EMAIL_REGEX.test(rawVal);
    const isPhoneValue = !isEmailValue && PHONE_REGEX.test(rawVal);
    const isUrlValue = URL_REGEX.test(rawVal);

    return (
      <article
        key={item.id}
        ref={(node) => {
          if (node) cardRefs.current.set(item.id, node);
          else cardRefs.current.delete(item.id);
        }}
        className={`pi-card pi-card--${item.itemType}${item.isPinned ? ' is-pinned' : ''}${
          isGrabbed ? ' is-grabbed' : ''
        }${isDraggingThis ? ' is-dragging' : ''}`}
        aria-label={item.title}
      >
        <div className="pi-card-top">
          <div className="pi-card-title-row">
            {canReorder && groupItems.length > 1 && (
              <button
                type="button"
                ref={(node) => {
                  if (node) handleRefs.current.set(item.id, node);
                  else handleRefs.current.delete(item.id);
                }}
                className={`pi-drag-handle${isGrabbed ? ' is-grabbed' : ''}`}
                aria-label={`Reorder ${item.title}`}
                aria-pressed={isGrabbed}
                title="Drag to reorder, or press Space and use arrow keys"
                onPointerDown={(e) => handlePointerDragStart(e, item, groupKey, groupItems)}
                onKeyDown={(e) => handleDragHandleKeyDown(e, item, groupKey, groupItems)}
                onBlur={() => {
                  if (isGrabbed && !suppressGrabBlurRef.current) {
                    setGrabbedState(null);
                  }
                }}
              >
                <GripVertical size={14} aria-hidden="true" />
              </button>
            )}
            <span className={`pi-type-icon pi-type-icon--${item.itemType}`} aria-hidden="true">
              <TypeIcon size={14} />
            </span>
            <h4 className="pi-card-title">{item.title}</h4>
          </div>

          <div className="pi-card-badges">
            <span className="pi-type-tag">{meta.shortLabel}</span>
            {isOwner && (
              <span
                className={`pi-vis-badge${item.isShared ? ' is-shared' : ' is-private'}`}
                title={
                  item.isShared
                    ? 'Visible to collaborators (read-only)'
                    : 'Private — only visible to you'
                }
              >
                {item.isShared ? <Users size={11} /> : <Lock size={11} />}
                <span>{item.isShared ? 'Shared' : 'Private'}</span>
              </span>
            )}
            {item.isPinned && (
              <span className="pi-pin-badge" title="Pinned">
                <Pin size={11} />
              </span>
            )}
          </div>
        </div>

        {/* Item body by type */}
        <div className="pi-card-body">
          {item.itemType === 'link' && item.value && (
            <div className="pi-value-row">
              <a
                href={normalizeHref(item.value)}
                target="_blank"
                rel="noopener noreferrer"
                className="pi-link-anchor"
                title={item.value}
              >
                <span className="pi-link-text">{item.value}</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="pi-icon-btn"
                onClick={() => handleCopy(item.value, `${item.id}-val`)}
                title="Copy URL"
                aria-label="Copy URL"
              >
                {copiedKey === `${item.id}-val` ? (
                  <Check size={14} className="pi-copied" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>
          )}

          {item.itemType === 'credential' && (
            <div className="pi-cred-stack">
              {item.value && (
                <div className="pi-value-row">
                  <span className="pi-cred-label">ID</span>
                  <code className="pi-code-val">{item.value}</code>
                  <button
                    type="button"
                    className="pi-icon-btn"
                    onClick={() => handleCopy(item.value, `${item.id}-id`)}
                    title="Copy ID / Username"
                    aria-label="Copy ID or username"
                  >
                    {copiedKey === `${item.id}-id` ? (
                      <Check size={14} className="pi-copied" />
                    ) : (
                      <Copy size={14} />
                    )}
                  </button>
                </div>
              )}
              {item.secretValue && (
                <div className="pi-value-row">
                  <span className="pi-cred-label">Pass</span>
                  <code className={`pi-code-val${isRevealed ? '' : ' is-masked'}`}>
                    {isRevealed ? item.secretValue : '••••••••••••'}
                  </code>
                  <button
                    type="button"
                    className="pi-icon-btn"
                    onClick={() => toggleReveal(item.id)}
                    title={isRevealed ? 'Hide password' : 'Reveal password'}
                    aria-label={isRevealed ? 'Hide password' : 'Reveal password'}
                    aria-pressed={isRevealed}
                  >
                    {isRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button
                    type="button"
                    className="pi-icon-btn"
                    onClick={() => handleCopy(item.secretValue, `${item.id}-sec`)}
                    title="Copy password"
                    aria-label="Copy password"
                  >
                    {copiedKey === `${item.id}-sec` ? (
                      <Check size={14} className="pi-copied" />
                    ) : (
                      <Copy size={14} />
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {item.itemType === 'kv' && item.value && (
            <div className="pi-value-row pi-kv-row">
              <code className="pi-code-val">
                <span className="pi-kv-key">{item.title}</span>
                <span className="pi-kv-eq"> = </span>
                <span className="pi-kv-val">{item.value}</span>
              </code>
              <div className="pi-kv-actions">
                <button
                  type="button"
                  className="pi-mini-copy-btn"
                  onClick={() => handleCopy(item.value, `${item.id}-val`)}
                  title="Copy value only"
                >
                  {copiedKey === `${item.id}-val` ? (
                    <>
                      <Check size={12} className="pi-copied" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>Val</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="pi-mini-copy-btn"
                  onClick={() => handleCopy(formatEnvLine(item.title, item.value), `${item.id}-env`)}
                  title="Copy as KEY=VALUE"
                >
                  {copiedKey === `${item.id}-env` ? (
                    <>
                      <Check size={12} className="pi-copied" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <span>KEY=VAL</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {item.itemType === 'command' && item.value && (
            <div className="pi-command-wrap">
              <pre className="pi-command-pre">
                <span className="pi-command-prompt" aria-hidden="true">$ </span>
                <code>{item.value}</code>
              </pre>
              <button
                type="button"
                className="pi-command-copy-btn"
                onClick={() => handleCopy(item.value, `${item.id}-val`)}
                title="Copy command"
                aria-label="Copy command"
              >
                {copiedKey === `${item.id}-val` ? (
                  <Check size={13} className="pi-copied" />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>
          )}

          {item.itemType === 'contact' && item.value && (
            <div className="pi-value-row">
              {isUrlValue ? (
                <a
                  href={normalizeHref(rawVal)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pi-link-anchor"
                  title={rawVal}
                >
                  <span className="pi-link-text">{rawVal}</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              ) : (
                <span className="pi-contact-val">{rawVal}</span>
              )}
              {isEmailValue && (
                <a
                  href={`mailto:${rawVal}`}
                  className="pi-icon-btn"
                  title={`Email ${rawVal}`}
                  aria-label={`Email ${rawVal}`}
                >
                  <Mail size={14} />
                </a>
              )}
              {isPhoneValue && (
                <a
                  href={`tel:${rawVal.replace(/\s+/g, '')}`}
                  className="pi-icon-btn"
                  title={`Call ${rawVal}`}
                  aria-label={`Call ${rawVal}`}
                >
                  <Phone size={14} />
                </a>
              )}
              <button
                type="button"
                className="pi-icon-btn"
                onClick={() => handleCopy(rawVal, `${item.id}-val`)}
                title="Copy contact"
                aria-label="Copy contact"
              >
                {copiedKey === `${item.id}-val` ? (
                  <Check size={14} className="pi-copied" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>
          )}

          {item.itemType === 'debug' && item.value && (
            <div className="pi-debug-wrap">
              {isUrlValue ? (
                <a
                  href={normalizeHref(rawVal)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pi-link-anchor"
                  title={rawVal}
                >
                  <span className="pi-link-text">{rawVal}</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              ) : (
                <p className="pi-debug-text">{item.value}</p>
              )}
              <button
                type="button"
                className="pi-icon-btn pi-note-copy"
                onClick={() => handleCopy(item.value, `${item.id}-val`)}
                title="Copy debug info"
                aria-label="Copy debug info"
              >
                {copiedKey === `${item.id}-val` ? (
                  <Check size={14} className="pi-copied" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>
          )}

          {item.itemType === 'note' && item.value && (
            <div className="pi-note-wrap">
              <p className="pi-note-text">{item.value}</p>
              <button
                type="button"
                className="pi-icon-btn pi-note-copy"
                onClick={() => handleCopy(item.value, `${item.id}-val`)}
                title="Copy note"
                aria-label="Copy note"
              >
                {copiedKey === `${item.id}-val` ? (
                  <Check size={14} className="pi-copied" />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </div>
          )}

          {item.extraNote && <p className="pi-extra-note">{item.extraNote}</p>}
        </div>

        {(isOwner || isGrabbed) && (
          <div className="pi-card-actions">
            {isGrabbed ? (
              <span className="pi-grab-hint" aria-hidden="true">
                ↑↓ to move · Space to drop · Esc to cancel
              </span>
            ) : (
              <span className="pi-card-cat-tag">{item.category || 'General'}</span>
            )}
            {isOwner && (
              <div className="pi-card-action-btns">
                {isConfirmingDelete ? (
                  <>
                    <button
                      type="button"
                      className="pi-inline-danger-btn"
                      disabled={isBusy}
                      onClick={() => handleConfirmDelete(item.id)}
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      className="pi-inline-cancel-btn"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="pi-action-btn"
                      disabled={isBusy}
                      onClick={() => handleTogglePin(item)}
                      title={item.isPinned ? 'Unpin' : 'Pin to top'}
                      aria-label={item.isPinned ? 'Unpin item' : 'Pin item to top'}
                    >
                      {item.isPinned ? <PinOff size={13} /> : <Pin size={13} />}
                    </button>
                    <button
                      type="button"
                      className="pi-action-btn"
                      disabled={isBusy}
                      onClick={() => handleStartEdit(item)}
                      title="Edit"
                      aria-label="Edit item"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="pi-action-btn is-danger"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(item.id)}
                      title="Delete"
                      aria-label="Delete item"
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      className="pi-backdrop"
      role="presentation"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onPointerUp={(e) => {
        if (backdropPointerDownRef.current && e.target === e.currentTarget) {
          onClose?.();
        }
        backdropPointerDownRef.current = false;
      }}
    >
      <aside
        className={`pi-drawer${isPointerDragging ? ' is-reordering' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="pi-sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        {/* 1. Header */}
        <header className="pi-header">
          <div className="pi-header-title-wrap">
            <div className="pi-header-icon" aria-hidden="true">
              <BookOpen size={17} />
            </div>
            <div className="pi-header-text">
              <div className="pi-header-top-line">
                <h2 id={titleId} className="pi-title">
                  {project.name}
                </h2>
                <span className="pi-count-pill">{items.length}</span>
                <span className={`pi-status-pill pi-status-pill--${currentStatus} is-compact`}>
                  <span className="pi-status-dot" aria-hidden="true" />
                  {PROJECT_STATUS_LABEL[currentStatus] || 'Active'}
                </span>
              </div>
              <p className="pi-subtitle">
                {isOwner ? 'Project Info Hub' : 'Shared Project Info · Read-Only'}
              </p>
            </div>
          </div>

          <div className="pi-header-actions">
            {isOwner && !formOpen && (
              <button
                type="button"
                className="pi-btn pi-btn--primary pi-header-add-btn"
                onClick={() => handleStartAdd('link')}
              >
                <Plus size={15} />
                <span>Add Info</span>
              </button>
            )}
            <button
              type="button"
              className="pi-close-btn"
              onClick={onClose}
              aria-label="Close Project Info"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div ref={scrollBodyRef} className="pi-scroll-body">
          {/* 2. Compact Overview Strip */}
          <section className="pi-summary-card" aria-label="Project overview">
            {editingSummary && isOwner ? (
              <form className="pi-summary-form" onSubmit={handleSaveSummary}>
                <div className="pi-field">
                  <label htmlFor={statusSelectId} className="pi-field-label">
                    Project Status
                  </label>
                  <CustomSelect
                    id={statusSelectId}
                    value={summaryStatus}
                    options={PROJECT_STATUS_OPTIONS}
                    onChange={setSummaryStatus}
                    disabled={summaryBusy}
                    ariaLabel="Project Status"
                    className="pi-select-trigger"
                    menuClassName="pi-select-menu"
                    maxMenuHeight={320}
                  />
                </div>
                <div className="pi-field">
                  <label htmlFor={descInputId} className="pi-field-label">
                    Overview / Notes
                  </label>
                  <textarea
                    id={descInputId}
                    className="pi-textarea"
                    rows={3}
                    maxLength={500}
                    placeholder="Short overview, goals, tech stack, or where to find key resources…"
                    value={summaryDesc}
                    onChange={(e) => setSummaryDesc(e.target.value)}
                    disabled={summaryBusy}
                  />
                </div>
                <div className="pi-form-actions">
                  <button
                    type="button"
                    className="pi-btn pi-btn--ghost"
                    onClick={() => setEditingSummary(false)}
                    disabled={summaryBusy}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="pi-btn pi-btn--primary" disabled={summaryBusy}>
                    {summaryBusy ? 'Saving…' : 'Save Overview'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="pi-summary-strip">
                <div className="pi-summary-strip-text">
                  <span className={`pi-status-pill pi-status-pill--${currentStatus}`}>
                    <span className="pi-status-dot" aria-hidden="true" />
                    {PROJECT_STATUS_LABEL[currentStatus] || 'Active'}
                  </span>
                  {project.description ? (
                    <p className="pi-summary-desc">{project.description}</p>
                  ) : (
                    <p className="pi-summary-desc is-empty">
                      {isOwner
                        ? 'Add a brief overview, tech stack, or current focus.'
                        : 'No project overview added yet.'}
                    </p>
                  )}
                </div>
                {isOwner && (
                  <button
                    type="button"
                    className="pi-summary-edit-btn"
                    onClick={() => {
                      setSummaryStatus(project.projectStatus || 'active');
                      setSummaryDesc(project.description || '');
                      setEditingSummary(true);
                    }}
                  >
                    <Pencil size={12} />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* 3. Inline Composer (Add / Edit Form) */}
          {isOwner && formOpen && (
            <form className="pi-item-form" onSubmit={handleSubmitForm} aria-label={form.id ? 'Edit Info Item' : 'Add Project Info'}>
              <div className="pi-item-form-header">
                <h3>{form.id ? 'Edit Info Item' : 'Add Project Info'}</h3>
                <button
                  type="button"
                  className="pi-icon-btn"
                  onClick={() => {
                    setFormOpen(false);
                    setFormError('');
                    setIsCustomSection(false);
                  }}
                  aria-label="Cancel form"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="pi-field">
                <label htmlFor={typeSelectId} className="pi-field-label">
                  What are you adding?
                </label>
                <CustomSelect
                  id={typeSelectId}
                  value={form.itemType}
                  options={composerTypeOptions}
                  onChange={handleSelectFormType}
                  ariaLabel="What are you adding?"
                  className="pi-select-trigger"
                  menuClassName="pi-select-menu"
                  maxMenuHeight={340}
                />
              </div>

              <div className="pi-form-grid">
                <div className="pi-field">
                  <label htmlFor={itemTitleId} className="pi-field-label">
                    Title / Label <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={itemTitleId}
                    type="text"
                    className="pi-input"
                    maxLength={120}
                    placeholder={activeTypeMeta.titlePlaceholder}
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    autoFocus
                    required
                  />
                </div>

                <div className="pi-field">
                  <label
                    htmlFor={isCustomSection ? customSectionId : sectionSelectId}
                    className="pi-field-label"
                  >
                    Section
                  </label>
                  {isCustomSection ? (
                    <div className="pi-custom-section-wrap">
                      <input
                        ref={customSectionInputRef}
                        id={customSectionId}
                        type="text"
                        className="pi-input"
                        maxLength={40}
                        placeholder="e.g. FDE Course, Production, Client Info"
                        value={customSectionText}
                        onChange={(e) => setCustomSectionText(e.target.value)}
                      />
                      <button
                        type="button"
                        className="pi-pick-existing-btn"
                        onClick={() => {
                          setIsCustomSection(false);
                          setCustomSectionText('');
                        }}
                      >
                        Pick existing
                      </button>
                    </div>
                  ) : (
                    <CustomSelect
                      id={sectionSelectId}
                      value={form.category}
                      options={composerSectionOptions}
                      onChange={handleSelectSection}
                      ariaLabel="Section"
                      className="pi-select-trigger"
                      menuClassName="pi-select-menu"
                      maxMenuHeight={300}
                    />
                  )}
                </div>
              </div>

              <div className="pi-field">
                <label htmlFor={itemValueId} className="pi-field-label">
                  {activeTypeMeta.valueLabel}
                </label>
                {form.itemType === 'command' ? (
                  <textarea
                    id={itemValueId}
                    className="pi-textarea pi-textarea--mono"
                    rows={3}
                    maxLength={5000}
                    placeholder={activeTypeMeta.valuePlaceholder}
                    value={form.value}
                    onChange={(e) => setForm((prev) => ({ ...prev, value: e.target.value }))}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                ) : form.itemType === 'note' || form.itemType === 'debug' ? (
                  <textarea
                    id={itemValueId}
                    className="pi-textarea"
                    rows={4}
                    maxLength={5000}
                    placeholder={activeTypeMeta.valuePlaceholder}
                    value={form.value}
                    onChange={(e) => setForm((prev) => ({ ...prev, value: e.target.value }))}
                  />
                ) : (
                  <input
                    id={itemValueId}
                    type="text"
                    className="pi-input"
                    maxLength={5000}
                    placeholder={activeTypeMeta.valuePlaceholder}
                    value={form.value}
                    onChange={(e) => setForm((prev) => ({ ...prev, value: e.target.value }))}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                )}
              </div>

              {form.itemType === 'credential' && (
                <div className="pi-field">
                  <label htmlFor={itemSecretId} className="pi-field-label">
                    Password / Secret
                  </label>
                  <div className="pi-secret-input-wrap">
                    <input
                      id={itemSecretId}
                      type={showFormSecret ? 'text' : 'password'}
                      className="pi-input"
                      maxLength={500}
                      autoComplete="new-password"
                      placeholder="Enter password or API key…"
                      value={form.secretValue}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, secretValue: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="pi-icon-btn pi-secret-eye"
                      onClick={() => setShowFormSecret((s) => !s)}
                      aria-label={showFormSecret ? 'Hide password' : 'Show password'}
                      aria-pressed={showFormSecret}
                    >
                      {showFormSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              )}

              <div className="pi-field">
                <label htmlFor={itemNoteId} className="pi-field-label">
                  Helper Note <span className="pi-optional">(optional)</span>
                </label>
                <input
                  id={itemNoteId}
                  type="text"
                  className="pi-input"
                  maxLength={500}
                  placeholder={activeTypeMeta.notePlaceholder}
                  value={form.extraNote}
                  onChange={(e) => setForm((prev) => ({ ...prev, extraNote: e.target.value }))}
                />
              </div>

              <div className="pi-toggles-row">
                <button
                  type="button"
                  className={`pi-toggle-pill${form.isPinned ? ' is-on' : ''}`}
                  onClick={() => setForm((prev) => ({ ...prev, isPinned: !prev.isPinned }))}
                  aria-pressed={form.isPinned}
                >
                  <Pin size={13} />
                  <span>{form.isPinned ? 'Pinned to top' : 'Pin to top'}</span>
                </button>

                <button
                  type="button"
                  className={`pi-toggle-pill${form.isShared ? ' is-shared-on' : ' is-private-on'}`}
                  onClick={() => {
                    setVisibilityTouched(true);
                    setForm((prev) => ({ ...prev, isShared: !prev.isShared }));
                  }}
                  aria-pressed={form.isShared}
                >
                  {form.isShared ? <Users size={13} /> : <Lock size={13} />}
                  <span>
                    {form.isShared ? 'Shared with collaborators' : 'Private — Only me'}
                  </span>
                </button>
              </div>

              {formError && (
                <p className="pi-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="pi-form-actions">
                <button
                  type="button"
                  className="pi-btn pi-btn--ghost"
                  onClick={() => {
                    setFormOpen(false);
                    setFormError('');
                    setIsCustomSection(false);
                  }}
                  disabled={formBusy}
                >
                  Cancel
                </button>
                <button type="submit" className="pi-btn pi-btn--primary" disabled={formBusy}>
                  {formBusy ? 'Saving…' : form.id ? 'Save Changes' : 'Add Item'}
                </button>
              </div>
            </form>
          )}

          {/* 4. Clean <search> Filter Bar */}
          {items.length > 0 && (
            <search className="pi-controls" aria-label="Filter project info">
              <div className="pi-controls-row">
                <div className="pi-search-wrap">
                  <Search size={14} className="pi-search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="pi-search-input"
                    placeholder="Search titles, URLs, commands, notes…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search project info"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="pi-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className={`pi-pinned-toggle${pinnedOnly ? ' is-active' : ''}`}
                  onClick={() => setPinnedOnly((p) => !p)}
                  aria-pressed={pinnedOnly}
                  title="Show pinned items only"
                >
                  <Pin size={13} aria-hidden="true" />
                  <span>Pinned</span>
                  {counts.pinned > 0 && <span className="pi-pill-num">{counts.pinned}</span>}
                </button>
              </div>

              <div className="pi-filter-dropdowns">
                <CustomSelect
                  value={typeFilter}
                  options={filterTypeOptions}
                  onChange={setTypeFilter}
                  ariaLabel="Filter by info type"
                  className="pi-filter-select"
                  menuClassName="pi-select-menu"
                  maxMenuHeight={320}
                />
                <CustomSelect
                  value={sectionFilter}
                  options={filterSectionOptions}
                  onChange={setSectionFilter}
                  ariaLabel="Filter by section"
                  className="pi-filter-select"
                  menuClassName="pi-select-menu"
                  maxMenuHeight={300}
                />
              </div>

              {hasActiveFilters && (
                <div className="pi-filter-status">
                  <span>
                    Showing {filteredItems.length} of {items.length}
                    {isOwner ? ' · Clear filters to reorder' : ''}
                  </span>
                  <button type="button" className="pi-clear-filters-btn" onClick={clearFilters}>
                    Clear filters
                  </button>
                </div>
              )}
            </search>
          )}

          {/* 5. Items List / Guided Empty State */}
          {loading ? (
            <div className="pi-empty-state">
              <p>Loading project info…</p>
            </div>
          ) : items.length === 0 ? (
            <div className="pi-empty-state pi-empty-state--guided">
              <BookOpen size={26} className="pi-empty-icon" aria-hidden="true" />
              <h3>Organize everything about this project</h3>
              <p>
                {isOwner
                  ? 'Keep links, logins, .env config, commands, contacts, and bug triage notes in one place—separate from your Kanban tasks.'
                  : 'The project owner has not shared any global info for this project yet.'}
              </p>

              {isOwner && !formOpen && (
                <div className="pi-starter-grid" aria-label="Quick-start templates">
                  {STARTER_CARDS.map((starter) => {
                    const meta = ITEM_TYPE_META[starter.itemType];
                    const Icon = meta.icon;
                    return (
                      <button
                        key={starter.itemType}
                        type="button"
                        className="pi-starter-card"
                        onClick={() => handleStartAdd(starter.itemType, starter.section)}
                      >
                        <span
                          className={`pi-type-icon pi-type-icon--${starter.itemType}`}
                          aria-hidden="true"
                        >
                          <Icon size={15} />
                        </span>
                        <span className="pi-starter-text">
                          <span className="pi-starter-title">{starter.title}</span>
                          <span className="pi-starter-desc">{starter.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="pi-empty-state">
              <h3>No matching items</h3>
              <p>Try clearing your search or choosing a different type or section.</p>
              <button type="button" className="pi-btn pi-btn--ghost" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : (
            <div className="pi-sections">
              {displayedPinnedItems.length > 0 && (
                <section className="pi-section" aria-label="Pinned items">
                  <div className="pi-section-header">
                    <div className="pi-section-header-left">
                      <Pin size={12} aria-hidden="true" />
                      <span>Pinned</span>
                      <span className="pi-section-count">{displayedPinnedItems.length}</span>
                    </div>
                  </div>
                  <div
                    ref={(node) => {
                      if (node) listRefs.current.set('__pinned__', node);
                      else listRefs.current.delete('__pinned__');
                    }}
                    className="pi-card-list"
                  >
                    {displayedPinnedItems.map((item) =>
                      renderCard(item, '__pinned__', displayedPinnedItems),
                    )}
                  </div>
                </section>
              )}

              {displayedSectionEntries.map(([secName, groupItems], secIdx) => {
                const groupKey = `section:${secName}`;
                const showSectionMove = canReorder && displayedSectionEntries.length > 1;
                return (
                  <section key={secName} className="pi-section" aria-label={secName}>
                    <div className="pi-section-header">
                      <div className="pi-section-header-left">
                        <span>{secName}</span>
                        <span className="pi-section-count">{groupItems.length}</span>
                      </div>
                      {showSectionMove && (
                        <div className="pi-section-move-btns">
                          <button
                            type="button"
                            className="pi-section-move-btn"
                            disabled={secIdx === 0}
                            onClick={() => handleMoveSection(secIdx, -1)}
                            title={`Move "${secName}" up`}
                            aria-label={`Move section ${secName} up`}
                          >
                            <ArrowUp size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="pi-section-move-btn"
                            disabled={secIdx === displayedSectionEntries.length - 1}
                            onClick={() => handleMoveSection(secIdx, 1)}
                            title={`Move "${secName}" down`}
                            aria-label={`Move section ${secName} down`}
                          >
                            <ArrowDown size={12} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div
                      ref={(node) => {
                        if (node) listRefs.current.set(groupKey, node);
                        else listRefs.current.delete(groupKey);
                      }}
                      className="pi-card-list"
                    >
                      {groupItems.map((item) => renderCard(item, groupKey, groupItems))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
