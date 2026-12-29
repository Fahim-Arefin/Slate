import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckSquare,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Link2,
  List,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Send,
  StickyNote,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  addComment,
  createSubtask,
  deleteComment,
  deleteSubtask,
  deleteTaskImages,
  fetchComments,
  getTaskImageUrls,
  reorderSubtasks,
  toggleSubtask,
  updateSubtaskTitle,
  uploadTaskImage,
} from '../services/v2Api';
import { addDaysISO, getTodayISO } from '../utils/dates';
import { formatFileSize } from '../utils/imageOptimize';
import {
  clearModalDraft,
  getDraftStorageKey,
  readModalDraft,
  writeModalDraft,
} from '../utils/taskDrafts';
import CustomSelect from './CustomSelect';
import DatePicker from './DatePicker';
import ImageCropperModal from './ImageCropperModal';

const PRESET_TAGS = ['bug', 'feature', 'urgent', 'design', 'backend', 'docs'];
const MAX_TAGS = 8;
const MAX_LINKS = 5;
const MAX_IMAGES = 3;
const MAX_BULLET_POINTS = 30;
const VALID_MODAL_TABS = new Set(['overview', 'plan', 'bullets', 'checklist', 'media']);
const TEXTAREA_HEIGHTS_STORAGE_KEY = 'slate_textarea_heights_v1';
const MIN_TEXTAREA_HEIGHT = 78;
const MAX_TEXTAREA_HEIGHT = 520;

function readSavedTextareaHeight(key) {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(TEXTAREA_HEIGHTS_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const val = Number(map?.[key]);
    if (!Number.isFinite(val) || val < MIN_TEXTAREA_HEIGHT) return null;
    return Math.min(MAX_TEXTAREA_HEIGHT, Math.round(val));
  } catch {
    return null;
  }
}

function writeSavedTextareaHeight(key, height) {
  if (!key || !Number.isFinite(height)) return;
  const clamped = Math.min(MAX_TEXTAREA_HEIGHT, Math.max(MIN_TEXTAREA_HEIGHT, Math.round(height)));
  try {
    const raw = localStorage.getItem(TEXTAREA_HEIGHTS_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const next = map && typeof map === 'object' ? { ...map, [key]: clamped } : { [key]: clamped };
    localStorage.setItem(TEXTAREA_HEIGHTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore blocked or full storage.
  }
}

function createBulletId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeBulletPoints(list) {
  return (Array.isArray(list) ? list : [])
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `bp-legacy-${idx}`,
      title: String(item.title || ''),
      details: String(item.details || ''),
    }));
}

function appendTagIfValid(tags, rawTag) {
  const clean = String(rawTag || '').trim().replace(/^#/, '').slice(0, 32);
  if (!clean) return tags;
  if (tags.length >= MAX_TAGS) return tags;
  if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) return tags;
  return [...tags, clean];
}

function validateAndBuildLink(rawTitle, rawUrl, currentCount) {
  if (currentCount >= MAX_LINKS) {
    return { error: `Maximum ${MAX_LINKS} links per task.` };
  }
  let cleanUrl = String(rawUrl || '').trim();
  if (!cleanUrl) {
    return { error: 'Please enter a valid http:// or https:// URL.' };
  }
  if (!/^https?:\/\//i.test(cleanUrl)) {
    cleanUrl = `https://${cleanUrl}`;
  }
  try {
    const parsed = new URL(cleanUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Invalid protocol');
    }
  } catch {
    return { error: 'Please enter a valid http:// or https:// URL.' };
  }
  const cleanTitle =
    String(rawTitle || '').trim().slice(0, 80) || cleanUrl.replace(/^https?:\/\//i, '').slice(0, 50);

  return {
    link: { title: cleanTitle, url: cleanUrl.slice(0, 500) },
  };
}

function serializeSubtasksSnapshot(list) {
  return JSON.stringify(
    (Array.isArray(list) ? list : []).map((s, idx) => ({
      id: s.id || s.tempId || String(idx),
      title: String(s.title || '').trim(),
      isCompleted: Boolean(s.isCompleted),
    })),
  );
}

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
];

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_OPTIONS = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const RECURRENCE_OPTIONS = [
  { value: '', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekdays', label: 'Weekdays (Mon–Fri)' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

function createInitialForm(editingTask, defaultStatus, defaultProjectId, templateDraft = null) {
  if (editingTask) {
    return {
      title: editingTask.title || '',
      notes: editingTask.notes || '',
      collaboratorNote: editingTask.collaboratorNote || '',
      startDate: editingTask.startDate || '',
      endDate: editingTask.endDate || '',
      priority: editingTask.priority || 'medium',
      status: editingTask.status || 'todo',
      projectId: editingTask.projectId || defaultProjectId || '',
      assigneeEmail: editingTask.assigneeEmail || '',
      sendEmail: true,
      tags: Array.isArray(editingTask.tags) ? [...editingTask.tags] : [],
      isBlocked: Boolean(editingTask.isBlocked),
      blockedReason: editingTask.blockedReason || '',
      recurrenceRule: editingTask.recurrenceRule || '',
      links: Array.isArray(editingTask.links) ? editingTask.links.map((l) => ({ ...l })) : [],
      bulletPoints: normalizeBulletPoints(editingTask.bulletPoints),
      images: Array.isArray(editingTask.images)
        ? editingTask.images.map((img) =>
            typeof img === 'string' ? { path: img, name: 'image', size: 0 } : { ...img },
          )
        : [],
    };
  }
  return {
    title: templateDraft?.title || '',
    notes: templateDraft?.notes || '',
    collaboratorNote: '',
    startDate: getTodayISO(),
    endDate: '',
    priority: templateDraft?.priority || 'medium',
    status: defaultStatus || 'todo',
    projectId: defaultProjectId || '',
    assigneeEmail: '',
    sendEmail: true,
    tags: Array.isArray(templateDraft?.tags) ? [...templateDraft.tags].slice(0, MAX_TAGS) : [],
    isBlocked: false,
    blockedReason: '',
    recurrenceRule: '',
    links: [],
    bulletPoints: [],
    images: [],
  };
}

function serializeFormSnapshot(form) {
  return JSON.stringify({
    title: form.title,
    notes: form.notes,
    collaboratorNote: form.collaboratorNote,
    startDate: form.startDate,
    endDate: form.endDate,
    priority: form.priority,
    status: form.status,
    projectId: form.projectId,
    assigneeEmail: form.assigneeEmail,
    sendEmail: form.sendEmail,
    tags: form.tags,
    isBlocked: form.isBlocked,
    blockedReason: form.blockedReason,
    recurrenceRule: form.recurrenceRule,
    links: form.links,
    bulletPoints: normalizeBulletPoints(form.bulletPoints).map((b) => ({
      id: b.id,
      title: b.title.trim(),
      details: b.details.trim(),
    })),
    images: form.images,
  });
}

function formatCommentTime(isoString) {
  if (!isoString) return '';
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts));
}

function getAuthorInitials(email) {
  const clean = String(email || '').trim();
  if (!clean) return '?';
  const local = clean.split('@')[0] || clean;
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

export default function TaskModal({
  isOpen,
  editingTask,
  templateDraft = null,
  initialTab = 'overview',
  initialOpenComments = false,
  initialSection = null,
  openNonce = 0,
  defaultStatus,
  defaultProjectId = '',
  ownedProjects = [],
  collaborators = [],
  profilesByEmail = {},
  isOwner = true,
  currentUserId = null,
  subtasks = [],
  onSubtasksChanged,
  onCommentCountChange,
  onClose,
  onSave,
}) {
  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);

  const titleId = useId();
  const titleInputId = useId();
  const notesInputId = useId();
  const collabNoteInputId = useId();
  const startDateId = useId();
  const endDateId = useId();
  const priorityId = useId();
  const statusId = useId();
  const projectSelectId = useId();
  const assigneeId = useId();
  const sendEmailId = useId();
  const recurrenceId = useId();
  const blockedId = useId();
  const blockedReasonId = useId();
  const errorId = useId();

  const [form, setForm] = useState(() =>
    createInitialForm(editingTask, defaultStatus, defaultProjectId, templateDraft),
  );
  const [initialSnapshot, setInitialSnapshot] = useState(() =>
    serializeFormSnapshot(
      createInitialForm(editingTask, defaultStatus, defaultProjectId, templateDraft),
    ),
  );
  const [activeTab, setActiveTab] = useState('overview');
  const [highlightedSection, setHighlightedSection] = useState(null);
  const sectionRefs = useRef({});
  const highlightTimerRef = useRef(null);
  const [error, setError] = useState('');

  // Tags input + drag reorder
  const [tagDraft, setTagDraft] = useState('');
  const [draggedTagIdx, setDraggedTagIdx] = useState(null);
  const [dragOverTagIdx, setDragOverTagIdx] = useState(null);

  // Links input
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');
  const linkUrlInputRef = useRef(null);

  // Bullet Points input & collapsible state (all collapsed by default)
  const [bulletTitleDraft, setBulletTitleDraft] = useState('');
  const [bulletDetailsDraft, setBulletDetailsDraft] = useState('');
  const [bulletError, setBulletError] = useState('');
  const bulletTitleInputRef = useRef(null);
  const bulletDetailsInputRef = useRef(null);
  const [editingBulletId, setEditingBulletId] = useState(null);
  const [editingBulletTitle, setEditingBulletTitle] = useState('');
  const [editingBulletDetails, setEditingBulletDetails] = useState('');
  const editingBulletCardRef = useRef(null);
  const commitEditBulletRef = useRef(null);
  const [expandedBulletIds, setExpandedBulletIds] = useState(() => new Set());
  const [draggedBulletIdx, setDraggedBulletIdx] = useState(null);
  const [dragOverBulletIdx, setDragOverBulletIdx] = useState(null);

  // Unified Checklist (drafted & saved together with Save Changes / Create Task)
  const [draftSubtasks, setDraftSubtasks] = useState([]);
  const [initialSubtasksSnapshot, setInitialSubtasksSnapshot] = useState('[]');
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [subtaskBusy, setSubtaskBusy] = useState(false);
  const [editingSubtaskKey, setEditingSubtaskKey] = useState(null);
  const [editingSubtaskText, setEditingSubtaskText] = useState('');
  const [draggedSubtaskIdx, setDraggedSubtaskIdx] = useState(null);
  const [dragOverSubtaskIdx, setDragOverSubtaskIdx] = useState(null);

  // Draft restore & accidental cancel guard
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const [showDiscardPrompt, setShowDiscardPrompt] = useState(false);
  const bypassCloseGuardRef = useRef(false);
  const keepDraftOnCloseRef = useRef(false);
  const isDirtyRef = useRef(false);

  // Images + lightbox (queue removals until Save so Cancel never breaks saved images)
  const [imageUrls, setImageUrls] = useState({});
  const [pendingImages, setPendingImages] = useState([]);
  const pendingImagesRef = useRef([]);
  pendingImagesRef.current = pendingImages;
  const [removedImagePaths, setRemovedImagePaths] = useState([]);
  const sessionUploadedPathsRef = useRef([]);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const [isDragOverImages, setIsDragOverImages] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [cropState, setCropState] = useState({ queue: [], total: 0 });
  const cropQueue = cropState.queue;
  const cropTotal = cropState.total;
  const [cropBusy, setCropBusy] = useState(false);

  // Comments (separate modal triggered from header)
  const [commentsModalOpen, setCommentsModalOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const commentsChannelSeqRef = useRef(0);
  const commentsBodyRef = useRef(null);
  const commentsListRef = useRef(null);
  const commentsEndRef = useRef(null);
  const commentsInitialScrolledRef = useRef(false);
  const collabNoteTextareaRef = useRef(null);
  const notesTextareaRef = useRef(null);

  const editingTaskId = editingTask?.id || null;
  const draftKey = getDraftStorageKey(editingTaskId, defaultProjectId);

  // Sync dialog open/close and reset/restore draft state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      const baseForm = createInitialForm(
        editingTask,
        defaultStatus,
        defaultProjectId,
        templateDraft,
      );
      const baseSubtasks = editingTaskId
        ? (Array.isArray(subtasks) ? subtasks : []).map((s) => ({ ...s }))
        : Array.isArray(templateDraft?.checklist)
          ? templateDraft.checklist
              .map((item, idx) => ({
                tempId: `tpl-${idx}-${Date.now()}`,
                title: String(item || '').trim(),
                isCompleted: false,
              }))
              .filter((s) => s.title)
          : [];

      const baseFormSnap = serializeFormSnapshot(baseForm);
      const baseSubSnap = serializeSubtasksSnapshot(baseSubtasks);
      setInitialSnapshot(baseFormSnap);
      setInitialSubtasksSnapshot(baseSubSnap);

      const savedDraft = readModalDraft(draftKey);
      let restoredInputs = null;
      if (savedDraft?.form && !templateDraft) {
        const mergedForm = {
          ...baseForm,
          ...savedDraft.form,
          bulletPoints: Array.isArray(savedDraft.form.bulletPoints)
            ? normalizeBulletPoints(savedDraft.form.bulletPoints)
            : baseForm.bulletPoints,
        };
        const restoredSubs = Array.isArray(savedDraft.draftSubtasks)
          ? savedDraft.draftSubtasks
          : baseSubtasks;
        const savedInputs =
          savedDraft.inputDrafts && typeof savedDraft.inputDrafts === 'object'
            ? savedDraft.inputDrafts
            : null;
        const hasPendingInputDraft = Boolean(
          savedInputs &&
            ((typeof savedInputs.tagDraft === 'string' && savedInputs.tagDraft.trim()) ||
              (typeof savedInputs.subtaskDraft === 'string' && savedInputs.subtaskDraft.trim()) ||
              (savedInputs.editingSubtaskKey &&
                (() => {
                  const orig = restoredSubs.find(
                    (s) => (s.id || s.tempId) === savedInputs.editingSubtaskKey,
                  );
                  return (
                    orig &&
                    String(savedInputs.editingSubtaskText || '').trim() !==
                      String(orig.title || '').trim()
                  );
                })()) ||
              (typeof savedInputs.linkTitle === 'string' && savedInputs.linkTitle.trim()) ||
              (typeof savedInputs.linkUrl === 'string' && savedInputs.linkUrl.trim()) ||
              (typeof savedInputs.bulletTitleDraft === 'string' &&
                savedInputs.bulletTitleDraft.trim()) ||
              (typeof savedInputs.bulletDetailsDraft === 'string' &&
                savedInputs.bulletDetailsDraft.trim()) ||
              (savedInputs.editingBulletId &&
                (() => {
                  const orig = mergedForm.bulletPoints.find(
                    (b) => b.id === savedInputs.editingBulletId,
                  );
                  return (
                    orig &&
                    (String(savedInputs.editingBulletTitle || '').trim() !==
                      String(orig.title || '').trim() ||
                      String(savedInputs.editingBulletDetails || '').trim() !==
                        String(orig.details || '').trim())
                  );
                })())),
        );
        const hasActualDiff =
          serializeFormSnapshot(mergedForm) !== baseFormSnap ||
          serializeSubtasksSnapshot(restoredSubs) !== baseSubSnap ||
          hasPendingInputDraft;
        if (hasActualDiff) {
          setForm(mergedForm);
          setDraftSubtasks(restoredSubs);
          restoredInputs = savedInputs;
          setRestoredFromDraft(true);
        } else {
          clearModalDraft(draftKey);
          setForm(baseForm);
          setDraftSubtasks(baseSubtasks);
          setRestoredFromDraft(false);
        }
      } else {
        setForm(baseForm);
        setDraftSubtasks(baseSubtasks);
        setRestoredFromDraft(false);
      }

      setActiveTab(VALID_MODAL_TABS.has(initialTab) ? initialTab : 'overview');
      setRemovedImagePaths([]);
      sessionUploadedPathsRef.current = [];
      setShowDiscardPrompt(false);
      bypassCloseGuardRef.current = false;
      keepDraftOnCloseRef.current = false;
      setError('');
      setTagDraft(typeof restoredInputs?.tagDraft === 'string' ? restoredInputs.tagDraft : '');
      setDraggedTagIdx(null);
      setDragOverTagIdx(null);
      setLinkTitle(typeof restoredInputs?.linkTitle === 'string' ? restoredInputs.linkTitle : '');
      setLinkUrl(typeof restoredInputs?.linkUrl === 'string' ? restoredInputs.linkUrl : '');
      setLinkError('');
      setBulletTitleDraft(
        typeof restoredInputs?.bulletTitleDraft === 'string' ? restoredInputs.bulletTitleDraft : '',
      );
      setBulletDetailsDraft(
        typeof restoredInputs?.bulletDetailsDraft === 'string'
          ? restoredInputs.bulletDetailsDraft
          : '',
      );
      setBulletError('');
      setEditingBulletId(restoredInputs?.editingBulletId || null);
      setEditingBulletTitle(
        typeof restoredInputs?.editingBulletTitle === 'string'
          ? restoredInputs.editingBulletTitle
          : '',
      );
      setEditingBulletDetails(
        typeof restoredInputs?.editingBulletDetails === 'string'
          ? restoredInputs.editingBulletDetails
          : '',
      );
      setExpandedBulletIds(new Set());
      setDraggedBulletIdx(null);
      setDragOverBulletIdx(null);
      setSubtaskDraft(
        typeof restoredInputs?.subtaskDraft === 'string' ? restoredInputs.subtaskDraft : '',
      );
      setEditingSubtaskKey(restoredInputs?.editingSubtaskKey || null);
      setEditingSubtaskText(
        typeof restoredInputs?.editingSubtaskText === 'string'
          ? restoredInputs.editingSubtaskText
          : '',
      );
      setDraggedSubtaskIdx(null);
      setDragOverSubtaskIdx(null);
      setImageError('');
      setLightboxItem(null);
      setCropState({ queue: [], total: 0 });
      setCropBusy(false);
      setCommentDraft('');
      setCommentsModalOpen(Boolean(initialOpenComments && editingTaskId));
      pendingImagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      pendingImagesRef.current = [];
      setPendingImages([]);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      bypassCloseGuardRef.current = true;
      dialog.close();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingTaskId, defaultStatus, defaultProjectId, templateDraft, draftKey, initialTab, initialOpenComments, openNonce]);

  // Jump to, scroll, focus, and pulse-highlight a target section when opened from a card chip or notification
  useEffect(() => {
    if (!isOpen || !initialSection) {
      setHighlightedSection(null);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
      return undefined;
    }

    setHighlightedSection(initialSection);
    let raf1 = 0;
    let raf2 = 0;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        const el = sectionRefs.current[initialSection];
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        }
        if (initialSection === 'title') {
          const titleEl = document.getElementById(titleInputId);
          if (titleEl && !titleEl.disabled) titleEl.focus({ preventScroll: true });
        } else if (initialSection === 'notes') {
          const notesEl = document.getElementById(notesInputId);
          if (notesEl && !notesEl.disabled) notesEl.focus({ preventScroll: true });
        } else if (initialSection === 'tags') {
          const tagInput = el?.querySelector('input[type="text"]:not(:disabled)');
          tagInput?.focus({ preventScroll: true });
        } else if (initialSection === 'blocked') {
          const reasonEl = document.getElementById(blockedReasonId);
          const toggleEl = document.getElementById(blockedId);
          const focusTarget = reasonEl || toggleEl;
          if (focusTarget && !focusTarget.disabled) focusTarget.focus({ preventScroll: true });
        } else if (initialSection === 'collabNote') {
          const collabEl = collabNoteTextareaRef.current || document.getElementById(collabNoteInputId);
          if (collabEl && !collabEl.disabled && !collabEl.readOnly) {
            collabEl.focus({ preventScroll: true });
          }
        }
      });
    });

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedSection(null);
      highlightTimerRef.current = null;
    }, 1950);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, [isOpen, initialSection, editingTaskId, openNonce, titleInputId, notesInputId, collabNoteInputId, blockedId, blockedReasonId]);

  const handleSelectTab = (nextTab) => {
    setActiveTab(nextTab);
    if (highlightedSection) {
      setHighlightedSection(null);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    }
  };

  // Revoke object URLs on unmount only
  useEffect(() => {
    return () => {
      pendingImagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      pendingImagesRef.current = [];
    };
  }, []);

  // Fetch signed URLs for saved images
  useEffect(() => {
    if (!isOpen) return undefined;
    const paths = (form.images || []).map((img) => img.path).filter(Boolean);
    if (paths.length === 0) {
      setImageUrls({});
      return undefined;
    }

    let cancelled = false;
    getTaskImageUrls(paths)
      .then((map) => {
        if (!cancelled) setImageUrls(map);
      })
      .catch(() => {
        // Non-blocking if signed URL lookup fails.
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, form.images]);

  // Fetch comments + subscribe to live comment updates for existing tasks
  useEffect(() => {
    if (!isOpen || !editingTaskId) {
      setComments([]);
      return undefined;
    }

    let cancelled = false;
    setCommentsLoading(true);
    fetchComments(editingTaskId)
      .then((rows) => {
        if (!cancelled) {
          setComments(rows);
          onCommentCountChange?.(editingTaskId, rows.length);
        }
      })
      .catch(() => {
        if (!cancelled) setComments([]);
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });

    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    const channelTopic = `task-comments-${editingTaskId}-${++commentsChannelSeqRef.current}`;
    const channel = supabase
      .channel(channelTopic)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'task_comments',
          filter: `task_id=eq.${editingTaskId}`,
        },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setComments((prev) => prev.filter((c) => c.id !== deletedId));
            }
            return;
          }
          const row = payload.new;
          if (!row?.id) return;
          const mapped = {
            id: row.id,
            taskId: row.task_id,
            authorId: row.author_id,
            authorEmail: row.author_email,
            body: row.body,
            createdAt: row.created_at,
          };
          setComments((prev) => {
            if (prev.some((c) => c.id === mapped.id)) {
              return prev.map((c) => (c.id === mapped.id ? mapped : c));
            }
            return [...prev, mapped];
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [isOpen, editingTaskId]);

  // Auto-scroll Comments view down to the latest message on open and new arrivals
  useEffect(() => {
    if (!commentsModalOpen) {
      commentsInitialScrolledRef.current = false;
      return undefined;
    }
    if (commentsLoading) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior =
      !commentsInitialScrolledRef.current || reducedMotion ? 'auto' : 'smooth';

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (commentsListRef.current) {
          commentsListRef.current.scrollTop = commentsListRef.current.scrollHeight;
        }
        if (commentsBodyRef.current) {
          commentsBodyRef.current.scrollTop = commentsBodyRef.current.scrollHeight;
        }
        commentsEndRef.current?.scrollIntoView({ behavior, block: 'end' });
        commentsInitialScrolledRef.current = true;
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [commentsModalOpen, commentsLoading, comments.length, editingTaskId]);

  // Restore & persist user-resized heights for Collaborator Note and Notes textareas
  const effectiveTabForResize = activeTab === 'comments' ? 'overview' : activeTab;
  const hasCollabNoteValue = Boolean(editingTask?.collaboratorNote?.trim());
  useEffect(() => {
    if (!isOpen) return undefined;

    const pairs = [
      {
        el: collabNoteTextareaRef.current,
        key: editingTaskId ? `collabNote:${editingTaskId}` : null,
      },
      {
        el: notesTextareaRef.current,
        key: `notes:${editingTaskId || 'new'}`,
      },
    ].filter((item) => item.el && item.key);

    if (pairs.length === 0) return undefined;

    for (const { el, key } of pairs) {
      const saved = readSavedTextareaHeight(key);
      if (saved) {
        el.style.height = `${saved}px`;
      } else {
        el.style.height = '';
      }
    }

    if (typeof ResizeObserver === 'undefined') return undefined;

    const keyByEl = new Map(pairs.map((p) => [p.el, p.key]));
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target;
        const key = keyByEl.get(el);
        if (!key) continue;
        // Only persist once the user explicitly drags to resize (browsers set inline style.height)
        if (!el.style.height) continue;
        const h = el.offsetHeight;
        if (h > 0) {
          writeSavedTextareaHeight(key, h);
        }
      }
    });

    for (const { el } of pairs) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [isOpen, editingTaskId, effectiveTabForResize, isOwner, hasCollabNoteValue]);

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    setLightboxItem(null);
    setCropState({ queue: [], total: 0 });
    setCropBusy(false);
    setCommentsModalOpen(false);
    setShowDiscardPrompt(false);
    if (!keepDraftOnCloseRef.current && sessionUploadedPathsRef.current.length > 0) {
      const orphanedPaths = [...sessionUploadedPathsRef.current];
      sessionUploadedPathsRef.current = [];
      deleteTaskImages(orphanedPaths).catch(() => {
        // Non-blocking storage cleanup for unsaved uploads.
      });
    }
    keepDraftOnCloseRef.current = false;
    bypassCloseGuardRef.current = false;
    pendingImagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    pendingImagesRef.current = [];
    setPendingImages([]);
    onClose();
  };

  const handleDiscardDraftBanner = () => {
    clearModalDraft(draftKey);
    const baseForm = createInitialForm(editingTask, defaultStatus, defaultProjectId, templateDraft);
    const baseSubs = editingTaskId
      ? (Array.isArray(subtasks) ? subtasks : []).map((s) => ({ ...s }))
      : [];
    setForm(baseForm);
    setDraftSubtasks(baseSubs);
    setInitialSnapshot(serializeFormSnapshot(baseForm));
    setInitialSubtasksSnapshot(serializeSubtasksSnapshot(baseSubs));
    setTagDraft('');
    setLinkTitle('');
    setLinkUrl('');
    setLinkError('');
    setSubtaskDraft('');
    setEditingSubtaskKey(null);
    setEditingSubtaskText('');
    setBulletTitleDraft('');
    setBulletDetailsDraft('');
    setBulletError('');
    setEditingBulletId(null);
    setEditingBulletTitle('');
    setEditingBulletDetails('');
    setExpandedBulletIds(new Set());
    setRemovedImagePaths([]);
    setRestoredFromDraft(false);
    setShowDiscardPrompt(false);
    setError('');
  };

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSelectChange = (field) => (nextValue) => {
    setForm((prev) => ({ ...prev, [field]: nextValue }));
    if (error) setError('');
  };

  const applyDueDatePreset = (offsetDays) => {
    if (!isOwner) return;
    if (offsetDays === null) {
      setForm((prev) => ({ ...prev, endDate: '' }));
      return;
    }
    const today = getTodayISO();
    const target = offsetDays === 0 ? today : addDaysISO(today, offsetDays);
    setForm((prev) => ({
      ...prev,
      endDate: target,
      startDate: prev.startDate && prev.startDate > target ? target : prev.startDate,
    }));
    if (error) setError('');
  };

  // ---------- Image Download Helper ----------
  const handleDownloadImage = async (url, filename = 'task-image') => {
    if (!url) return;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename || 'task-image';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // ---------- Tags ----------
  const handleAddTag = (rawTag) => {
    if (!isOwner) return;
    setForm((prev) => {
      const next = appendTagIfValid(prev.tags, rawTag);
      return next === prev.tags ? prev : { ...prev, tags: next };
    });
    setTagDraft('');
  };

  const handleRemoveTag = (tagToRemove) => {
    if (!isOwner) return;
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove),
    }));
  };

  const handleReorderTags = (fromIdx, toIdx) => {
    if (!isOwner || fromIdx === null || toIdx === null || fromIdx === toIdx) return;
    setForm((prev) => {
      const next = [...prev.tags];
      if (fromIdx < 0 || fromIdx >= next.length || toIdx < 0 || toIdx >= next.length) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, tags: next };
    });
  };

  // ---------- Reference Links ----------
  const handleAddLink = () => {
    if (!isOwner) return;
    setLinkError('');
    const result = validateAndBuildLink(linkTitle, linkUrl, form.links.length);
    if (result.error) {
      setLinkError(result.error);
      if (form.links.length < MAX_LINKS) {
        linkUrlInputRef.current?.focus();
      }
      return;
    }

    setForm((prev) => ({
      ...prev,
      links: [...prev.links, result.link],
    }));
    setLinkTitle('');
    setLinkUrl('');
  };

  const handleRemoveLink = (index) => {
    if (!isOwner) return;
    setForm((prev) => ({
      ...prev,
      links: prev.links.filter((_, idx) => idx !== index),
    }));
  };

  // ---------- Bullet Points (collapsible details, collapsed by default) ----------
  const handleToggleBulletExpand = (bulletId) => {
    setExpandedBulletIds((prev) => {
      const next = new Set(prev);
      if (next.has(bulletId)) {
        next.delete(bulletId);
      } else {
        next.add(bulletId);
      }
      return next;
    });
  };

  const handleToggleExpandAllBullets = () => {
    setExpandedBulletIds((prev) => {
      const allIds = form.bulletPoints.map((b) => b.id);
      const allOpen = allIds.length > 0 && allIds.every((id) => prev.has(id));
      return allOpen ? new Set() : new Set(allIds);
    });
  };

  const handleAddBullet = () => {
    if (!isOwner) return;
    setBulletError('');
    if (form.bulletPoints.length >= MAX_BULLET_POINTS) {
      setBulletError(`Maximum ${MAX_BULLET_POINTS} bullet points per task.`);
      return;
    }
    const cleanTitle = bulletTitleDraft.trim().slice(0, 200);
    if (!cleanTitle) {
      setBulletError('Please enter a bullet point title.');
      bulletTitleInputRef.current?.focus();
      return;
    }
    const cleanDetails = bulletDetailsDraft.trim().slice(0, 2000);
    const newPoint = { id: createBulletId(), title: cleanTitle, details: cleanDetails };
    setForm((prev) => ({
      ...prev,
      bulletPoints: [...prev.bulletPoints, newPoint],
    }));
    setBulletTitleDraft('');
    setBulletDetailsDraft('');
    bulletTitleInputRef.current?.focus();
  };

  const handleStartEditBullet = (bullet) => {
    if (!isOwner) return;
    setBulletError('');
    setEditingBulletId(bullet.id);
    setEditingBulletTitle(bullet.title || '');
    setEditingBulletDetails(bullet.details || '');
  };

  const handleCancelEditBullet = () => {
    setEditingBulletId(null);
    setEditingBulletTitle('');
    setEditingBulletDetails('');
    setBulletError('');
  };

  const handleCommitEditBullet = (allowRestoreOnEmpty = false) => {
    if (!editingBulletId) return;
    const cleanTitle = editingBulletTitle.trim().slice(0, 200);
    if (!cleanTitle) {
      if (allowRestoreOnEmpty) {
        setEditingBulletId(null);
        setEditingBulletTitle('');
        setEditingBulletDetails('');
        setBulletError('');
        return;
      }
      setBulletError('Bullet point title cannot be empty.');
      return;
    }
    const cleanDetails = editingBulletDetails.trim().slice(0, 2000);
    setForm((prev) => ({
      ...prev,
      bulletPoints: prev.bulletPoints.map((b) =>
        b.id === editingBulletId ? { ...b, title: cleanTitle, details: cleanDetails } : b,
      ),
    }));
    setEditingBulletId(null);
    setEditingBulletTitle('');
    setEditingBulletDetails('');
    setBulletError('');
  };
  commitEditBulletRef.current = handleCommitEditBullet;

  // Outside click commits edited bullet data and exits editing mode
  useEffect(() => {
    if (!isOpen || !editingBulletId) return undefined;
    const handlePointerDown = (event) => {
      if (
        editingBulletCardRef.current &&
        !editingBulletCardRef.current.contains(event.target)
      ) {
        commitEditBulletRef.current?.(true);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen, editingBulletId]);

  const handleDeleteBullet = (bulletId) => {
    if (!isOwner) return;
    setForm((prev) => ({
      ...prev,
      bulletPoints: prev.bulletPoints.filter((b) => b.id !== bulletId),
    }));
    setExpandedBulletIds((prev) => {
      if (!prev.has(bulletId)) return prev;
      const next = new Set(prev);
      next.delete(bulletId);
      return next;
    });
    if (editingBulletId === bulletId) {
      handleCancelEditBullet();
    }
  };

  const handleReorderBullets = (fromIdx, toIdx) => {
    if (!isOwner || fromIdx === null || toIdx === null || fromIdx === toIdx) return;
    setForm((prev) => {
      const next = [...prev.bulletPoints];
      if (fromIdx < 0 || fromIdx >= next.length || toIdx < 0 || toIdx >= next.length) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, bulletPoints: next };
    });
  };

  // ---------- Unified Checklist (drafted until Save Changes / Create Task) ----------
  const handleAddSubtask = () => {
    if (!isOwner) return;
    const trimmed = subtaskDraft.trim().slice(0, 200);
    if (!trimmed) return;
    setDraftSubtasks((prev) => [
      ...prev,
      {
        tempId: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: trimmed,
        isCompleted: false,
      },
    ]);
    setSubtaskDraft('');
  };

  const handleToggleSubtask = (subKey) => {
    setDraftSubtasks((prev) =>
      prev.map((s) => ((s.id || s.tempId) === subKey ? { ...s, isCompleted: !s.isCompleted } : s)),
    );
  };

  const handleStartEditSubtask = (sub) => {
    if (!isOwner) return;
    setEditingSubtaskKey(sub.id || sub.tempId);
    setEditingSubtaskText(sub.title || '');
  };

  const handleCommitEditSubtask = () => {
    if (!editingSubtaskKey) return;
    const trimmed = editingSubtaskText.trim().slice(0, 200);
    if (trimmed) {
      setDraftSubtasks((prev) =>
        prev.map((s) => ((s.id || s.tempId) === editingSubtaskKey ? { ...s, title: trimmed } : s)),
      );
    }
    setEditingSubtaskKey(null);
    setEditingSubtaskText('');
  };

  const handleDeleteSubtask = (subKey) => {
    if (!isOwner) return;
    setDraftSubtasks((prev) => prev.filter((s) => (s.id || s.tempId) !== subKey));
    if (editingSubtaskKey === subKey) {
      setEditingSubtaskKey(null);
      setEditingSubtaskText('');
    }
  };

  const handleReorderDraftSubtasks = (fromIdx, toIdx) => {
    if (!isOwner || fromIdx === null || toIdx === null || fromIdx === toIdx) return;
    setDraftSubtasks((prev) => {
      const next = [...prev];
      if (fromIdx < 0 || fromIdx >= next.length || toIdx < 0 || toIdx >= next.length) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  // ---------- Images ----------
  const totalImagesCount = form.images.length + pendingImages.length;

  const handleImageFiles = (fileList) => {
    if (!isOwner || !fileList || fileList.length === 0) return;
    setImageError('');

    const imageFiles = Array.from(fileList).filter((f) => f && f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setImageError('Please select valid image files (PNG, JPEG, WebP, GIF).');
      return;
    }

    const remaining = MAX_IMAGES - (totalImagesCount + cropQueue.length);
    if (remaining <= 0) {
      setImageError(`Maximum ${MAX_IMAGES} images per task.`);
      return;
    }

    const toProcess = imageFiles.slice(0, remaining);
    setCropState((prev) => ({
      queue: [...prev.queue, ...toProcess],
      total: prev.queue.length === 0 ? toProcess.length : prev.total + toProcess.length,
    }));
  };

  const handleImageCropConfirm = async (croppedFile) => {
    if (!croppedFile || cropBusy) return;
    if (!editingTaskId) {
      const pendingItem = {
        id: `${Date.now()}-${Math.random()}`,
        file: croppedFile,
        name: croppedFile.name || 'pasted-image.webp',
        size: croppedFile.size || 0,
        previewUrl: URL.createObjectURL(croppedFile),
      };
      setPendingImages((prev) => [...prev, pendingItem].slice(0, MAX_IMAGES));
      setCropState((prev) => {
        const nextQueue = prev.queue.slice(1);
        return {
          queue: nextQueue,
          total: nextQueue.length === 0 ? 0 : prev.total,
        };
      });
      return;
    }

    setCropBusy(true);
    setImageBusy(true);
    setImageError('');
    try {
      const meta = await uploadTaskImage(editingTaskId, croppedFile);
      if (meta?.path) {
        sessionUploadedPathsRef.current.push(meta.path);
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, meta].slice(0, MAX_IMAGES),
      }));
      setCropState((prev) => {
        const nextQueue = prev.queue.slice(1);
        return {
          queue: nextQueue,
          total: nextQueue.length === 0 ? 0 : prev.total,
        };
      });
    } catch (err) {
      setImageError(err?.message || 'Failed to upload image.');
      setCropState({ queue: [], total: 0 });
    } finally {
      setCropBusy(false);
      setImageBusy(false);
    }
  };

  const handleImageCropCancel = () => {
    if (cropBusy) return;
    setCropState({ queue: [], total: 0 });
  };

  // Queue storage deletion until handleSubmit so clicking Cancel never breaks saved images
  const handleRemoveSavedImage = (img) => {
    if (!isOwner) return;
    setImageError('');
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((item) => item.path !== img.path),
    }));
    if (img.path) {
      setRemovedImagePaths((prev) => (prev.includes(img.path) ? prev : [...prev, img.path]));
    }
  };

  const handleRemovePendingImage = (id) => {
    const target = pendingImagesRef.current.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
      pendingImagesRef.current = pendingImagesRef.current.filter((item) => item.id !== id);
    }
    setPendingImages((prev) => prev.filter((item) => item.id !== id));
  };

  const handleModalPaste = (event) => {
    if (!isOwner || cropQueue.length > 0) return;
    const items = event.clipboardData?.items;
    if (!items) return;
    const files = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      event.preventDefault();
      setActiveTab('media');
      handleImageFiles(files);
    }
  };

  // ---------- Comments ----------
  const handlePostComment = async () => {
    if (!editingTaskId || commentBusy) return;
    const trimmed = commentDraft.trim();
    if (!trimmed) return;

    setCommentBusy(true);
    try {
      const created = await addComment(editingTaskId, trimmed);
      setComments((prev) => {
        const next = prev.some((c) => c.id === created.id) ? prev : [...prev, created];
        onCommentCountChange?.(editingTaskId, next.length);
        return next;
      });
      setCommentDraft('');
    } catch (err) {
      setError(err?.message || 'Failed to post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    const prev = comments;
    const next = prev.filter((c) => c.id !== commentId);
    setComments(next);
    onCommentCountChange?.(editingTaskId, next.length);
    try {
      await deleteComment(commentId);
    } catch (err) {
      setComments(prev);
      onCommentCountChange?.(editingTaskId, prev.length);
      setError(err?.message || 'Failed to delete comment.');
    }
  };

  const hasPendingTagDraft = Boolean(isOwner && tagDraft.trim());
  const hasPendingSubtaskAdd = Boolean(isOwner && subtaskDraft.trim());
  const hasPendingSubtaskEdit = Boolean(
    isOwner &&
      editingSubtaskKey &&
      (() => {
        const orig = draftSubtasks.find((s) => (s.id || s.tempId) === editingSubtaskKey);
        return orig && editingSubtaskText.trim() !== String(orig.title || '').trim();
      })(),
  );
  const hasPendingLinkDraft = Boolean(isOwner && (linkTitle.trim() || linkUrl.trim()));
  const hasPendingBulletAdd = Boolean(
    isOwner && (bulletTitleDraft.trim() || bulletDetailsDraft.trim()),
  );
  const hasPendingBulletEdit = Boolean(
    isOwner &&
      editingBulletId &&
      (() => {
        const orig = form.bulletPoints.find((b) => b.id === editingBulletId);
        return (
          orig &&
          (editingBulletTitle.trim() !== String(orig.title || '').trim() ||
            editingBulletDetails.trim() !== String(orig.details || '').trim())
        );
      })(),
  );

  const isDirty = useMemo(() => {
    const formChanged = serializeFormSnapshot(form) !== initialSnapshot;
    const subtasksChanged = serializeSubtasksSnapshot(draftSubtasks) !== initialSubtasksSnapshot;
    return (
      formChanged ||
      subtasksChanged ||
      pendingImages.length > 0 ||
      removedImagePaths.length > 0 ||
      hasPendingTagDraft ||
      hasPendingSubtaskAdd ||
      hasPendingSubtaskEdit ||
      hasPendingLinkDraft ||
      hasPendingBulletAdd ||
      hasPendingBulletEdit
    );
  }, [
    form,
    initialSnapshot,
    draftSubtasks,
    initialSubtasksSnapshot,
    pendingImages.length,
    removedImagePaths.length,
    hasPendingTagDraft,
    hasPendingSubtaskAdd,
    hasPendingSubtaskEdit,
    hasPendingLinkDraft,
    hasPendingBulletAdd,
    hasPendingBulletEdit,
  ]);
  isDirtyRef.current = isDirty;

  const inputDraftsPayload = useMemo(
    () => ({
      tagDraft,
      subtaskDraft,
      editingSubtaskKey,
      editingSubtaskText,
      linkTitle,
      linkUrl,
      bulletTitleDraft,
      bulletDetailsDraft,
      editingBulletId,
      editingBulletTitle,
      editingBulletDetails,
    }),
    [
      tagDraft,
      subtaskDraft,
      editingSubtaskKey,
      editingSubtaskText,
      linkTitle,
      linkUrl,
      bulletTitleDraft,
      bulletDetailsDraft,
      editingBulletId,
      editingBulletTitle,
      editingBulletDetails,
    ],
  );

  // Auto-save unsaved draft to localStorage while modal is open and dirty
  useEffect(() => {
    if (!isOpen) return undefined;
    if (!isDirty) {
      if (!restoredFromDraft) {
        clearModalDraft(draftKey);
      }
      return undefined;
    }
    const timer = window.setTimeout(() => {
      writeModalDraft(draftKey, {
        form,
        draftSubtasks,
        inputDrafts: inputDraftsPayload,
        savedAt: Date.now(),
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [isOpen, isDirty, restoredFromDraft, draftKey, form, draftSubtasks, inputDraftsPayload]);

  const requestCloseModal = () => {
    if (bypassCloseGuardRef.current) {
      dialogRef.current?.close();
      return;
    }
    if (isDirtyRef.current) {
      setShowDiscardPrompt(true);
      return;
    }
    dialogRef.current?.close();
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const isOutside = (event) => {
      if (
        event.target instanceof Element &&
        event.target.closest('.date-picker-popover, .custom-select-menu')
      ) {
        return false;
      }
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event) => {
      if (cropQueue.length > 0 || commentsModalOpen) {
        pressedOutside = false;
        return;
      }
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (cropQueue.length === 0 && !commentsModalOpen && pressedOutside && isOutside(event)) {
        requestCloseModal();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [cropQueue.length, commentsModalOpen, isDirty]);

  const handleCloseKeepingDraft = () => {
    writeModalDraft(draftKey, {
      form,
      draftSubtasks,
      inputDrafts: inputDraftsPayload,
      savedAt: Date.now(),
    });
    keepDraftOnCloseRef.current = true;
    bypassCloseGuardRef.current = true;
    setShowDiscardPrompt(false);
    dialogRef.current?.close();
  };

  const handleCloseDiscardingChanges = () => {
    clearModalDraft(draftKey);
    keepDraftOnCloseRef.current = false;
    bypassCloseGuardRef.current = true;
    setShowDiscardPrompt(false);
    dialogRef.current?.close();
  };

  const prevAssignee = (editingTask?.assigneeEmail || '').trim().toLowerCase();
  const nextAssignee = form.assigneeEmail.trim().toLowerCase();
  const willTriggerAssignEmail =
    isOwner && Boolean(nextAssignee) && (!editingTask || nextAssignee !== prevAssignee);

  const selectedCollab = collaborators.find((c) => c.email.toLowerCase() === nextAssignee);
  const selectedAssigneeLabel = selectedCollab?.name || editingTask?.assigneeName || nextAssignee;

  const projectOptions = useMemo(
    () => ownedProjects.map((project) => ({ value: project.id, label: project.name })),
    [ownedProjects],
  );

  const assigneeOptions = useMemo(() => {
    const opts = [{ value: '', label: 'Unassigned (Me)' }];
    for (const collab of collaborators) {
      const cleanEmail = (collab.email || '').trim().toLowerCase();
      opts.push({
        value: collab.email,
        label: `${collab.name} (${collab.email})`,
        avatarUrl: profilesByEmail[cleanEmail] || null,
        avatarInitial: (collab.name || cleanEmail || '?').charAt(0).toUpperCase(),
      });
    }
    if (
      form.assigneeEmail &&
      !collaborators.some((c) => c.email.toLowerCase() === form.assigneeEmail.toLowerCase())
    ) {
      const cleanEmail = form.assigneeEmail.trim().toLowerCase();
      opts.push({
        value: form.assigneeEmail,
        label: `${editingTask?.assigneeName || form.assigneeEmail} (${form.assigneeEmail})`,
        avatarUrl: profilesByEmail[cleanEmail] || null,
        avatarInitial: (editingTask?.assigneeName || cleanEmail || '?').charAt(0).toUpperCase(),
      });
    }
    return opts;
  }, [collaborators, form.assigneeEmail, editingTask, profilesByEmail]);

  const syncEditedSubtasks = async (effectiveSubtasks = draftSubtasks) => {
    if (!editingTaskId) return;
    const originalList = Array.isArray(subtasks) ? subtasks : [];
    const originalById = new Map(originalList.map((s) => [s.id, s]));
    const draftIds = new Set(effectiveSubtasks.map((s) => s.id).filter(Boolean));

    if (isOwner) {
      const toDelete = originalList.filter((s) => !draftIds.has(s.id));
      await Promise.all(toDelete.map((s) => deleteSubtask(s.id)));
    }

    const finalList = [];
    for (let idx = 0; idx < effectiveSubtasks.length; idx += 1) {
      const item = effectiveSubtasks[idx];
      const targetPos = (idx + 1) * 1000;
      if (!item.id) {
        if (!isOwner) continue;
        let created = await createSubtask(editingTaskId, item.title, targetPos);
        if (item.isCompleted) {
          created = await toggleSubtask(created.id, true);
        }
        finalList.push(created);
      } else {
        const orig = originalById.get(item.id);
        let current = orig ? { ...orig } : { ...item };
        if (isOwner && orig && orig.title !== item.title) {
          current = await updateSubtaskTitle(item.id, item.title);
        }
        if (orig && Boolean(orig.isCompleted) !== Boolean(item.isCompleted)) {
          current = await toggleSubtask(item.id, Boolean(item.isCompleted));
        }
        finalList.push({ ...current, position: targetPos });
      }
    }

    if (isOwner && finalList.length > 0) {
      const orderChanged = finalList.some((sub, idx) => {
        const orig = originalById.get(sub.id);
        return !orig || orig.position !== (idx + 1) * 1000;
      });
      if (orderChanged) {
        const reordered = await reorderSubtasks(finalList);
        onSubtasksChanged?.(editingTaskId, reordered);
        return;
      }
    }
    onSubtasksChanged?.(editingTaskId, finalList);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (editingTask && !isDirty) return;

    if (!isOwner && editingTask) {
      setSubtaskBusy(true);
      try {
        if (serializeSubtasksSnapshot(draftSubtasks) !== initialSubtasksSnapshot) {
          await syncEditedSubtasks(draftSubtasks);
        }
        clearModalDraft(draftKey);
        bypassCloseGuardRef.current = true;
        onSave({
          id: editingTask.id,
          status: form.status,
          collaboratorNote: form.collaboratorNote.trim(),
          isBlocked: Boolean(form.isBlocked),
          blockedReason: form.isBlocked ? form.blockedReason.trim() : '',
          isCollaboratorUpdate: true,
        });
      } catch (err) {
        setError(err?.message || 'Failed to save progress.');
      } finally {
        setSubtaskBusy(false);
      }
      return;
    }

    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      setActiveTab('overview');
      setError('Please enter a task title.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setActiveTab('overview');
      setError('End date cannot be earlier than start date.');
      return;
    }

    // 0. Resolve pending custom tag draft
    const nextTags =
      isOwner && tagDraft.trim() ? appendTagIfValid(form.tags, tagDraft) : form.tags;

    // 1. Resolve pending checklist inline edit & add draft
    let nextSubtasks = draftSubtasks;
    if (isOwner && editingSubtaskKey) {
      const trimmedEdit = editingSubtaskText.trim().slice(0, 200);
      if (trimmedEdit) {
        nextSubtasks = nextSubtasks.map((s) =>
          (s.id || s.tempId) === editingSubtaskKey ? { ...s, title: trimmedEdit } : s,
        );
      }
    }
    if (isOwner && subtaskDraft.trim()) {
      const trimmedNewSub = subtaskDraft.trim().slice(0, 200);
      if (trimmedNewSub) {
        nextSubtasks = [
          ...nextSubtasks,
          {
            tempId: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: trimmedNewSub,
            isCompleted: false,
          },
        ];
      }
    }

    // 2. Resolve pending Reference Link draft (abort save if invalid)
    let nextLinks = form.links;
    if (isOwner && (linkTitle.trim() || linkUrl.trim())) {
      const result = validateAndBuildLink(linkTitle, linkUrl, nextLinks.length);
      if (result.error) {
        setActiveTab('media');
        setLinkError(result.error);
        window.requestAnimationFrame(() => linkUrlInputRef.current?.focus());
        return;
      }
      nextLinks = [...nextLinks, result.link];
    }

    // 3. Resolve pending Bullet Point inline edit & add draft
    let nextBulletPoints = form.bulletPoints;
    if (isOwner && editingBulletId) {
      const cleanEditTitle = editingBulletTitle.trim().slice(0, 200);
      if (!cleanEditTitle) {
        setActiveTab('bullets');
        setBulletError('Bullet point title cannot be empty.');
        return;
      }
      const cleanEditDetails = editingBulletDetails.trim().slice(0, 2000);
      nextBulletPoints = nextBulletPoints.map((b) =>
        b.id === editingBulletId ? { ...b, title: cleanEditTitle, details: cleanEditDetails } : b,
      );
    }
    if (isOwner && (bulletTitleDraft.trim() || bulletDetailsDraft.trim())) {
      const cleanNewBulletTitle = bulletTitleDraft.trim().slice(0, 200);
      if (!cleanNewBulletTitle) {
        setActiveTab('bullets');
        setBulletError('Please enter a bullet point title.');
        window.requestAnimationFrame(() => bulletTitleInputRef.current?.focus());
        return;
      }
      if (nextBulletPoints.length >= MAX_BULLET_POINTS) {
        setActiveTab('bullets');
        setBulletError(`Maximum ${MAX_BULLET_POINTS} bullet points per task.`);
        return;
      }
      nextBulletPoints = [
        ...nextBulletPoints,
        {
          id: createBulletId(),
          title: cleanNewBulletTitle,
          details: bulletDetailsDraft.trim().slice(0, 2000),
        },
      ];
    }

    if (editingTaskId && serializeSubtasksSnapshot(nextSubtasks) !== initialSubtasksSnapshot) {
      setSubtaskBusy(true);
      try {
        await syncEditedSubtasks(nextSubtasks);
      } catch (err) {
        setError(err?.message || 'Failed to save checklist changes.');
        setSubtaskBusy(false);
        return;
      } finally {
        setSubtaskBusy(false);
      }
    }

    if (removedImagePaths.length > 0) {
      const pathsToDelete = [...removedImagePaths];
      setRemovedImagePaths([]);
      deleteTaskImages(pathsToDelete).catch(() => {
        // Non-blocking storage cleanup.
      });
    }
    sessionUploadedPathsRef.current = [];
    clearModalDraft(draftKey);
    bypassCloseGuardRef.current = true;

    const assigneeEmail = nextAssignee;
    const assigneeName = assigneeEmail ? selectedAssigneeLabel : '';

    onSave({
      id: editingTask?.id,
      title: trimmedTitle,
      notes: form.notes.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      priority: form.priority,
      status: form.status,
      projectId: form.projectId || defaultProjectId,
      assigneeName,
      assigneeEmail,
      sendEmail: Boolean(form.sendEmail),
      tags: nextTags,
      isBlocked: Boolean(form.isBlocked),
      blockedReason: form.isBlocked ? form.blockedReason.trim() : '',
      recurrenceRule: form.recurrenceRule || '',
      links: nextLinks,
      images: form.images,
      bulletPoints: nextBulletPoints,
      initialSubtasks: !editingTask ? nextSubtasks.map((s) => s.title).filter(Boolean) : undefined,
      pendingImageFiles: !editingTask ? pendingImages.map((p) => p.file) : undefined,
    });
  };

  const completedSubtaskCount = draftSubtasks.filter((s) => s.isCompleted).length;
  const checklistTotal = draftSubtasks.length;
  const checklistPct =
    checklistTotal > 0 ? Math.round((completedSubtaskCount / checklistTotal) * 100) : 0;

  const mediaTotalCount = totalImagesCount + form.links.length;
  const allBulletsExpanded =
    form.bulletPoints.length > 0 &&
    form.bulletPoints.every((b) => expandedBulletIds.has(b.id));
  const effectiveTab = activeTab === 'comments' ? 'overview' : activeTab;
  const activeCropFile = cropQueue[0] || null;
  const cropQueueIndex = cropTotal > 0 ? Math.max(1, cropTotal - cropQueue.length + 1) : 1;

  return (
    <>
      <dialog
        ref={dialogRef}
        className="task-modal v2-task-modal v2-task-modal--fixed"
        aria-labelledby={titleId}
        closedby="none"
        onCancel={(event) => {
          event.preventDefault();
          if (commentsModalOpen) {
            setCommentsModalOpen(false);
            return;
          }
          requestCloseModal();
        }}
        onClose={handleDialogClose}
        onPaste={handleModalPaste}
      >
      <div className="v2-modal-shell">
        {/* Pinned Header: always visible across all tabs */}
        <header className="modal-header">
          <div className="v2-modal-title-group">
            <h1 id={titleId} className="modal-title">
              {!editingTask ? 'New Task' : form.title.trim() || editingTask.title || 'Edit Task'}
            </h1>
            {editingTask && (
              <div className="v2-modal-header-pills">
                <span className={`v2-status-badge v2-status-badge--${form.status || 'todo'}`}>
                  <span className="v2-status-dot" aria-hidden="true" />
                  {STATUS_LABELS[form.status] ?? 'To Do'}
                </span>
                <span
                  className={`badge badge-priority badge-priority--${form.priority || 'medium'}`}
                >
                  <span className="priority-dot" aria-hidden="true" />
                  {PRIORITY_LABELS[form.priority] ?? 'Medium'}
                </span>
                {form.isBlocked && (
                  <span className="badge v2-badge-blocked">
                    <Ban size={11} aria-hidden="true" />
                    Blocked
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="v2-modal-header-actions">
            {editingTaskId && (
              <button
                type="button"
                className={`btn btn-sm v2-header-comments-btn${comments.length > 0 ? ' has-comments' : ''}`}
                onClick={() => setCommentsModalOpen(true)}
                aria-label={`Open comments (${comments.length})`}
                title="Open task comments"
              >
                <MessageSquare size={14} aria-hidden="true" />
                <span>Comments</span>
                <span className="v2-header-comments-count">{comments.length}</span>
              </button>
            )}
            <button
              type="button"
              className="card-icon-btn"
              onClick={requestCloseModal}
              aria-label="Close modal"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {restoredFromDraft && (
          <div className="v2-draft-banner" role="status">
            <span>Unsaved draft restored.</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleDiscardDraftBanner}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Discard draft</span>
            </button>
          </div>
        )}

        {/* 5 Clean, Breathable Tabs */}
        <nav className="v2-modal-tabs" role="tablist" aria-label="Task sections">
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'overview'}
            className={`v2-modal-tab${effectiveTab === 'overview' ? ' is-active' : ''}`}
            onClick={() => handleSelectTab('overview')}
          >
            <FileText size={14} aria-hidden="true" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'plan'}
            className={`v2-modal-tab${effectiveTab === 'plan' ? ' is-active' : ''}`}
            onClick={() => handleSelectTab('plan')}
          >
            <Users size={14} aria-hidden="true" />
            <span>People &amp; Plan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'bullets'}
            className={`v2-modal-tab${effectiveTab === 'bullets' ? ' is-active' : ''}`}
            onClick={() => handleSelectTab('bullets')}
          >
            <List size={14} aria-hidden="true" />
            <span>Bullet Points</span>
            <span className="v2-tab-count">{form.bulletPoints.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'checklist'}
            className={`v2-modal-tab${effectiveTab === 'checklist' ? ' is-active' : ''}`}
            onClick={() => handleSelectTab('checklist')}
          >
            <CheckSquare size={14} aria-hidden="true" />
            <span>Checklist</span>
            <span className="v2-tab-count">
              {editingTaskId ? `${completedSubtaskCount}/${draftSubtasks.length}` : checklistTotal}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'media'}
            className={`v2-modal-tab${effectiveTab === 'media' ? ' is-active' : ''}`}
            onClick={() => handleSelectTab('media')}
          >
            <ImageIcon size={14} aria-hidden="true" />
            <span>Media &amp; Links</span>
            <span className="v2-tab-count">{mediaTotalCount}</span>
          </button>
        </nav>

        {/* UNIFIED 5-TAB FORM: Overview, People & Plan, Bullet Points, Checklist, Media & Links */}
        <form className="v2-modal-details-form" onSubmit={handleSubmit} noValidate>
            <div
              className={`modal-body v2-modal-body${
                effectiveTab === 'checklist' || effectiveTab === 'bullets'
                  ? ' v2-modal-body--checklist'
                  : ''
              }`}
            >
              {/* TAB 1: OVERVIEW */}
              {effectiveTab === 'overview' && (
                <>
                  {!isOwner && editingTask && (
                    <div className="modal-role-banner" role="note">
                      <Lock size={14} aria-hidden="true" />
                      <span>
                        Assigned to you. You can update <strong>Status</strong>,{' '}
                        <strong>Blocked</strong> state, toggle <strong>Checklist</strong> items,
                        leave a <strong>Collaborator Note</strong>, and post{' '}
                        <strong>Comments</strong>.
                      </span>
                    </div>
                  )}

                  <div
                    ref={(el) => {
                      sectionRefs.current.title = el;
                    }}
                    className={`field v2-jump-section${
                      highlightedSection === 'title' ? ' is-section-highlighted' : ''
                    }`}
                  >
                    <label htmlFor={titleInputId} className="field-label">
                      Title <span className="required-mark">*</span>
                    </label>
                    <input
                      id={titleInputId}
                      type="text"
                      className="field-input"
                      placeholder="e.g., Prepare quarterly review notes"
                      value={form.title}
                      onChange={handleChange('title')}
                      maxLength={200}
                      required
                      disabled={!isOwner}
                      autoFocus={isOwner && !initialSection}
                      aria-describedby={error ? errorId : undefined}
                    />
                  </div>

                  <div
                    ref={(el) => {
                      sectionRefs.current.notes = el;
                    }}
                    className={`field v2-jump-section${
                      highlightedSection === 'notes' ? ' is-section-highlighted' : ''
                    }`}
                  >
                    <label htmlFor={notesInputId} className="field-label">
                      {isOwner ? 'Notes' : 'Owner Instructions'}{' '}
                      <span className="optional-mark">(optional)</span>
                    </label>
                    <textarea
                      ref={notesTextareaRef}
                      id={notesInputId}
                      className="field-textarea"
                      rows={4}
                      placeholder={
                        isOwner ? 'Add context or details...' : 'No instructions provided.'
                      }
                      value={form.notes}
                      onChange={handleChange('notes')}
                      disabled={!isOwner}
                    />
                  </div>

                  <div className="field-row">
                    <div
                      ref={(el) => {
                        sectionRefs.current.status = el;
                      }}
                      className={`field v2-jump-section${
                        highlightedSection === 'status' ? ' is-section-highlighted' : ''
                      }`}
                    >
                      <label htmlFor={statusId} className="field-label">
                        Status
                      </label>
                      <CustomSelect
                        id={statusId}
                        ariaLabel="Status"
                        value={form.status}
                        options={STATUS_OPTIONS}
                        onChange={handleSelectChange('status')}
                      />
                    </div>

                    <div
                      ref={(el) => {
                        sectionRefs.current.priority = el;
                      }}
                      className={`field v2-jump-section${
                        highlightedSection === 'priority' ? ' is-section-highlighted' : ''
                      }`}
                    >
                      <label htmlFor={priorityId} className="field-label">
                        Priority
                      </label>
                      <CustomSelect
                        id={priorityId}
                        ariaLabel="Priority"
                        value={form.priority}
                        options={PRIORITY_OPTIONS}
                        onChange={handleSelectChange('priority')}
                        disabled={!isOwner}
                      />
                    </div>
                  </div>

                  <div
                    ref={(el) => {
                      sectionRefs.current.dates = el;
                    }}
                    className={`v2-modal-dates-section v2-jump-section${
                      highlightedSection === 'dates' ? ' is-section-highlighted' : ''
                    }`}
                  >
                    <div className="field-row">
                      <div className="field">
                        <label htmlFor={startDateId} className="field-label">
                          Start Date
                        </label>
                        <DatePicker
                          id={startDateId}
                          value={form.startDate}
                          onChange={(next) => {
                            setForm((prev) => ({ ...prev, startDate: next }));
                            if (error) setError('');
                          }}
                          disabled={!isOwner}
                          placeholder="Select start date…"
                          ariaLabel="Start Date"
                        />
                      </div>

                      <div className="field">
                        <label htmlFor={endDateId} className="field-label">
                          End Date
                        </label>
                        <DatePicker
                          id={endDateId}
                          value={form.endDate}
                          min={form.startDate || ''}
                          onChange={(next) => {
                            setForm((prev) => ({ ...prev, endDate: next }));
                            if (error) setError('');
                          }}
                          disabled={!isOwner}
                          placeholder="Select end date…"
                          ariaLabel="End Date"
                        />
                      </div>
                    </div>

                    {isOwner && (
                      <div className="date-presets" role="group" aria-label="Quick due date presets">
                        <span className="date-presets-label">Due:</span>
                        <button
                          type="button"
                          className="date-preset-chip"
                          onClick={() => applyDueDatePreset(0)}
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          className="date-preset-chip"
                          onClick={() => applyDueDatePreset(1)}
                        >
                          Tomorrow
                        </button>
                        <button
                          type="button"
                          className="date-preset-chip"
                          onClick={() => applyDueDatePreset(7)}
                        >
                          Next Week
                        </button>
                        {form.endDate && (
                          <button
                            type="button"
                            className="date-preset-chip date-preset-chip--clear"
                            onClick={() => applyDueDatePreset(null)}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* TAB 2: PEOPLE & PLAN */}
              {effectiveTab === 'plan' && (
                <>
                  {isOwner && ownedProjects.length > 1 && (
                    <div
                      ref={(el) => {
                        sectionRefs.current.project = el;
                      }}
                      className={`field v2-jump-section${
                        highlightedSection === 'project' ? ' is-section-highlighted' : ''
                      }`}
                    >
                      <label htmlFor={projectSelectId} className="field-label">
                        Project
                      </label>
                      <CustomSelect
                        id={projectSelectId}
                        ariaLabel="Project"
                        value={form.projectId}
                        options={projectOptions}
                        onChange={handleSelectChange('projectId')}
                      />
                    </div>
                  )}

                  {isOwner ? (
                    <div className="field-row">
                      <div
                        ref={(el) => {
                          sectionRefs.current.assignee = el;
                        }}
                        className={`field v2-jump-section${
                          highlightedSection === 'assignee' ? ' is-section-highlighted' : ''
                        }`}
                      >
                        <label htmlFor={assigneeId} className="field-label">
                          Assign To <span className="optional-mark">(optional)</span>
                        </label>
                        <CustomSelect
                          id={assigneeId}
                          ariaLabel="Assign To"
                          value={form.assigneeEmail}
                          options={assigneeOptions}
                          onChange={handleSelectChange('assigneeEmail')}
                        />
                      </div>

                      <div
                        ref={(el) => {
                          sectionRefs.current.recurrence = el;
                        }}
                        className={`field v2-jump-section${
                          highlightedSection === 'recurrence' ? ' is-section-highlighted' : ''
                        }`}
                      >
                        <label htmlFor={recurrenceId} className="field-label">
                          <Repeat size={13} aria-hidden="true" />
                          <span>Recurrence</span>
                        </label>
                        <CustomSelect
                          id={recurrenceId}
                          ariaLabel="Recurrence"
                          value={form.recurrenceRule}
                          options={RECURRENCE_OPTIONS}
                          onChange={handleSelectChange('recurrenceRule')}
                        />
                      </div>
                    </div>
                  ) : (
                    form.recurrenceRule && (
                      <div
                        ref={(el) => {
                          sectionRefs.current.recurrence = el;
                        }}
                        className={`v2-readonly-meta v2-jump-section${
                          highlightedSection === 'recurrence' ? ' is-section-highlighted' : ''
                        }`}
                      >
                        <Repeat size={13} aria-hidden="true" />
                        <span>
                          Repeats:{' '}
                          {RECURRENCE_OPTIONS.find((o) => o.value === form.recurrenceRule)?.label ||
                            form.recurrenceRule}
                        </span>
                      </div>
                    )
                  )}

                  {willTriggerAssignEmail && (
                    <label htmlFor={sendEmailId} className="email-notify-toggle">
                      <input
                        id={sendEmailId}
                        type="checkbox"
                        checked={form.sendEmail}
                        onChange={handleChange('sendEmail')}
                      />
                      <Mail size={14} aria-hidden="true" />
                      <span>Send email notification to {selectedAssigneeLabel}</span>
                    </label>
                  )}

                  {/* Mark as Blocked */}
                  <div
                    ref={(el) => {
                      sectionRefs.current.blocked = el;
                    }}
                    className={`v2-blocked-box v2-jump-section${form.isBlocked ? ' is-blocked' : ''}${
                      highlightedSection === 'blocked' ? ' is-section-highlighted' : ''
                    }`}
                  >
                    <label htmlFor={blockedId} className="v2-blocked-toggle">
                      <input
                        id={blockedId}
                        type="checkbox"
                        checked={form.isBlocked}
                        onChange={handleChange('isBlocked')}
                      />
                      <Ban size={14} aria-hidden="true" />
                      <span>Mark as Blocked</span>
                    </label>
                    {form.isBlocked && (
                      <input
                        id={blockedReasonId}
                        type="text"
                        className="field-input v2-blocked-reason-input"
                        placeholder="Why is this task blocked? (optional)"
                        maxLength={300}
                        value={form.blockedReason}
                        onChange={handleChange('blockedReason')}
                        aria-label="Blocker reason"
                      />
                    )}
                  </div>

                  {/* Tags */}
                  {(isOwner || form.tags.length > 0) && (
                    <div
                      ref={(el) => {
                        sectionRefs.current.tags = el;
                      }}
                      className={`field v2-tags-field v2-jump-section${
                        highlightedSection === 'tags' ? ' is-section-highlighted' : ''
                      }`}
                    >
                      <div className="v2-tags-header-row">
                        <div className="field-label">
                          <Tag size={13} aria-hidden="true" />
                          <span>Tags</span>
                          <span className="v2-badge-pill">
                            {form.tags.length}/{MAX_TAGS}
                          </span>
                        </div>
                        {isOwner && form.tags.length > 1 && (
                          <span className="v2-tags-reorder-hint">
                            <GripVertical size={12} aria-hidden="true" />
                            <span>Drag tags to reorder</span>
                          </span>
                        )}
                      </div>

                      {form.tags.length > 0 && (
                        <div className="v2-tag-list">
                          {form.tags.map((tag, tagIdx) => (
                            <span
                              key={tag}
                              className={`v2-tag-pill${isOwner && form.tags.length > 1 ? ' is-draggable' : ''}${
                                draggedTagIdx === tagIdx ? ' is-dragging' : ''
                              }${
                                dragOverTagIdx === tagIdx && draggedTagIdx !== null && draggedTagIdx !== tagIdx
                                  ? ' is-drag-over'
                                  : ''
                              }`}
                              draggable={isOwner && form.tags.length > 1}
                              onDragStart={(e) => {
                                if (!isOwner) return;
                                setDraggedTagIdx(tagIdx);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', String(tagIdx));
                              }}
                              onDragOver={(e) => {
                                if (draggedTagIdx === null || draggedTagIdx === tagIdx) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverTagIdx !== tagIdx) setDragOverTagIdx(tagIdx);
                              }}
                              onDragLeave={() => {
                                if (dragOverTagIdx === tagIdx) setDragOverTagIdx(null);
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                handleReorderTags(draggedTagIdx, tagIdx);
                                setDraggedTagIdx(null);
                                setDragOverTagIdx(null);
                              }}
                              onDragEnd={() => {
                                setDraggedTagIdx(null);
                                setDragOverTagIdx(null);
                              }}
                              title={isOwner && form.tags.length > 1 ? 'Drag to reorder tag' : undefined}
                            >
                              {isOwner && form.tags.length > 1 && (
                                <GripVertical size={11} className="v2-tag-grip" aria-hidden="true" />
                              )}
                              <span>#{tag}</span>
                              {isOwner && (
                                <button
                                  type="button"
                                  className="v2-tag-remove"
                                  onClick={() => handleRemoveTag(tag)}
                                  aria-label={`Remove tag ${tag}`}
                                >
                                  <X size={11} aria-hidden="true" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}

                      {isOwner && form.tags.length < MAX_TAGS && (
                        <>
                          <div className="v2-inline-add">
                            <input
                              type="text"
                              className="field-input"
                              placeholder="Add custom tag…"
                              maxLength={32}
                              value={tagDraft}
                              onChange={(e) => setTagDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddTag(tagDraft);
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleAddTag(tagDraft)}
                              disabled={!tagDraft.trim()}
                            >
                              <Plus size={14} aria-hidden="true" />
                              <span>Add</span>
                            </button>
                          </div>
                          <div className="v2-tag-presets">
                            {PRESET_TAGS.filter(
                              (preset) => !form.tags.some((t) => t.toLowerCase() === preset),
                            ).map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                className="date-preset-chip"
                                onClick={() => handleAddTag(preset)}
                              >
                                +{preset}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Collaborator Note (editable by collaborator, read-only for owner) */}
                  {!isOwner && editingTask && (
                    <div
                      ref={(el) => {
                        sectionRefs.current.collabNote = el;
                      }}
                      className={`field v2-jump-section${
                        highlightedSection === 'collabNote' ? ' is-section-highlighted' : ''
                      }`}
                    >
                      <label htmlFor={collabNoteInputId} className="field-label field-label--collab">
                        <StickyNote size={13} aria-hidden="true" />
                        <span>Collaborator Note</span>
                        <span className="optional-mark">(visible to owner)</span>
                      </label>
                      <textarea
                        ref={collabNoteTextareaRef}
                        id={collabNoteInputId}
                        className="field-textarea"
                        rows={3}
                        placeholder="Share a quick progress update, blocker, or completion note..."
                        value={form.collaboratorNote}
                        onChange={handleChange('collaboratorNote')}
                      />
                    </div>
                  )}

                  {isOwner && editingTask?.collaboratorNote?.trim() && (
                    <div
                      ref={(el) => {
                        sectionRefs.current.collabNote = el;
                      }}
                      className={`collab-note-readonly v2-jump-section${
                        highlightedSection === 'collabNote' ? ' is-section-highlighted' : ''
                      }`}
                      role="note"
                    >
                      <div className="collab-note-readonly-header">
                        <StickyNote size={13} aria-hidden="true" />
                        <span>
                          Collaborator Note
                          {editingTask.assigneeName ? ` from ${editingTask.assigneeName}` : ''}
                        </span>
                      </div>
                      <textarea
                        ref={collabNoteTextareaRef}
                        readOnly
                        className="field-textarea collab-note-readonly-textarea"
                        rows={3}
                        value={editingTask.collaboratorNote.trim()}
                        aria-label="Collaborator note"
                      />
                    </div>
                  )}
                </>
              )}

              {/* TAB 4: MEDIA & LINKS */}
              {effectiveTab === 'media' && (
                <>
                  {/* Task Images */}
                  <div
                    ref={(el) => {
                      sectionRefs.current.images = el;
                    }}
                    className={`field v2-jump-section${
                      highlightedSection === 'images' ? ' is-section-highlighted' : ''
                    }`}
                  >
                    <div className="field-label">
                      <ImageIcon size={13} aria-hidden="true" />
                      <span>Task Images</span>
                      <span className="v2-badge-pill">
                        {totalImagesCount}/{MAX_IMAGES}
                      </span>
                    </div>

                    {(form.images.length > 0 || pendingImages.length > 0) && (
                      <div className="v2-image-grid">
                        {form.images.map((img) => {
                          const signedUrl = imageUrls[img.path];
                          const imgName = img.name || 'task-image';
                          return (
                            <div key={img.path} className="v2-image-thumb">
                              {signedUrl ? (
                                <button
                                  type="button"
                                  className="v2-image-thumb-btn"
                                  onClick={() => setLightboxItem({ url: signedUrl, name: imgName })}
                                  title={`View ${imgName}`}
                                >
                                  <img src={signedUrl} alt={imgName} />
                                </button>
                              ) : (
                                <div className="v2-image-thumb-placeholder">Loading…</div>
                              )}
                              {signedUrl && (
                                <button
                                  type="button"
                                  className="v2-image-download-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDownloadImage(signedUrl, imgName);
                                  }}
                                  aria-label={`Download ${imgName}`}
                                  title={`Download ${imgName}`}
                                >
                                  <Download size={12} aria-hidden="true" />
                                </button>
                              )}
                              {isOwner && (
                                <button
                                  type="button"
                                  className="v2-image-remove-btn"
                                  onClick={() => handleRemoveSavedImage(img)}
                                  aria-label={`Remove ${imgName}`}
                                  title="Remove image"
                                >
                                  <X size={12} aria-hidden="true" />
                                </button>
                              )}
                              <span className="v2-image-meta">
                                {img.size ? formatFileSize(img.size) : imgName}
                              </span>
                            </div>
                          );
                        })}

                        {pendingImages.map((item) => (
                          <div key={item.id} className="v2-image-thumb">
                            <button
                              type="button"
                              className="v2-image-thumb-btn"
                              onClick={() =>
                                setLightboxItem({ url: item.previewUrl, name: item.name })
                              }
                              title={`Preview ${item.name}`}
                            >
                              <img src={item.previewUrl} alt={item.name} />
                            </button>
                            <button
                              type="button"
                              className="v2-image-download-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadImage(item.previewUrl, item.name);
                              }}
                              aria-label={`Download ${item.name}`}
                              title={`Download ${item.name}`}
                            >
                              <Download size={12} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="v2-image-remove-btn"
                              onClick={() => handleRemovePendingImage(item.id)}
                              aria-label={`Remove ${item.name}`}
                              title="Remove image"
                            >
                              <X size={12} aria-hidden="true" />
                            </button>
                            <span className="v2-image-meta">{formatFileSize(item.size)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {!isOwner && totalImagesCount === 0 && (
                      <p className="v2-comments-empty">No images attached to this task.</p>
                    )}

                    {isOwner && totalImagesCount < MAX_IMAGES && (
                      <div
                        className={`v2-image-dropzone${isDragOverImages ? ' is-drag-over' : ''}`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOverImages(true);
                        }}
                        onDragLeave={() => setIsDragOverImages(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragOverImages(false);
                          handleImageFiles(e.dataTransfer?.files);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRef.current?.click();
                          }
                        }}
                      >
                        <Upload size={14} aria-hidden="true" />
                        <span>
                          {imageBusy
                            ? 'Optimizing & uploading…'
                            : 'Click, drop, or paste (Ctrl+V) an image'}
                        </span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          hidden
                          onChange={(e) => {
                            handleImageFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </div>
                    )}

                    {imageError && <p className="form-error">{imageError}</p>}
                  </div>

                  {/* Reference Links */}
                  <div
                    ref={(el) => {
                      sectionRefs.current.links = el;
                    }}
                    className={`field v2-jump-section${
                      highlightedSection === 'links' ? ' is-section-highlighted' : ''
                    }`}
                  >
                    <div className="field-label">
                      <Link2 size={13} aria-hidden="true" />
                      <span>Reference Links</span>
                      <span className="v2-badge-pill">
                        {form.links.length}/{MAX_LINKS}
                      </span>
                    </div>

                    {form.links.length > 0 ? (
                      <div className="v2-links-list">
                        {form.links.map((link, idx) => (
                          <div key={`${link.url}-${idx}`} className="v2-link-chip">
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="v2-link-anchor"
                            >
                              <ExternalLink size={12} aria-hidden="true" />
                              <span>{link.title || link.url}</span>
                            </a>
                            {isOwner && (
                              <button
                                type="button"
                                className="v2-tag-remove"
                                onClick={() => handleRemoveLink(idx)}
                                aria-label={`Remove link ${link.title || link.url}`}
                              >
                                <X size={11} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      !isOwner && <p className="v2-comments-empty">No reference links attached.</p>
                    )}

                    {isOwner && form.links.length < MAX_LINKS && (
                      <div className="v2-link-inputs">
                        <input
                          type="text"
                          className="field-input"
                          placeholder="Label (optional)"
                          maxLength={80}
                          value={linkTitle}
                          onChange={(e) => setLinkTitle(e.target.value)}
                        />
                        <input
                          ref={linkUrlInputRef}
                          type="url"
                          className={`field-input${linkError ? ' is-invalid' : ''}`}
                          placeholder="https://…"
                          maxLength={500}
                          value={linkUrl}
                          onChange={(e) => {
                            setLinkUrl(e.target.value);
                            if (linkError) setLinkError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddLink();
                            }
                          }}
                          aria-invalid={Boolean(linkError)}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={handleAddLink}
                          disabled={!linkTitle.trim() && !linkUrl.trim()}
                        >
                          <Plus size={14} aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      </div>
                    )}
                    {linkError && <p className="form-error">{linkError}</p>}
                  </div>
                </>
              )}

              {/* TAB 3: BULLET POINTS (collapsible details, collapsed by default) */}
              {effectiveTab === 'bullets' && (
                <div
                  ref={(el) => {
                    sectionRefs.current.bullets = el;
                  }}
                  className={`v2-bullets-tab-container v2-jump-section${
                    highlightedSection === 'bullets' ? ' is-section-highlighted' : ''
                  }`}
                >
                  <div className="v2-bullets-toolbar">
                    <span className="v2-bullets-count-label">
                      <List size={13} aria-hidden="true" />
                      <span>
                        {isOwner
                          ? `${form.bulletPoints.length}/${MAX_BULLET_POINTS} points`
                          : `${form.bulletPoints.length} ${
                              form.bulletPoints.length === 1 ? 'point' : 'points'
                            }`}
                      </span>
                    </span>
                    {form.bulletPoints.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm v2-bullets-toggle-all"
                        aria-expanded={allBulletsExpanded}
                        onClick={handleToggleExpandAllBullets}
                      >
                        {allBulletsExpanded ? 'Collapse all' : 'Expand all'}
                      </button>
                    )}
                  </div>

                  {form.bulletPoints.length > 0 ? (
                    <ul className="v2-bullet-list" aria-label="Bullet points">
                      {form.bulletPoints.map((bullet, idx) => {
                        const isExpanded = expandedBulletIds.has(bullet.id);
                        const isEditingThis = editingBulletId === bullet.id;
                        const canDrag =
                          isOwner && form.bulletPoints.length > 1 && !isEditingThis;
                        return (
                          <li
                            key={bullet.id}
                            className={`v2-bullet-item${isEditingThis ? ' is-editing' : ''}${
                              draggedBulletIdx === idx ? ' is-dragging' : ''
                            }${
                              dragOverBulletIdx === idx &&
                              draggedBulletIdx !== null &&
                              draggedBulletIdx !== idx
                                ? ' is-drag-over'
                                : ''
                            }`}
                            draggable={canDrag}
                            onDragStart={(e) => {
                              if (!canDrag) return;
                              setDraggedBulletIdx(idx);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(idx));
                            }}
                            onDragOver={(e) => {
                              if (draggedBulletIdx === null || draggedBulletIdx === idx) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverBulletIdx !== idx) setDragOverBulletIdx(idx);
                            }}
                            onDragLeave={() => {
                              if (dragOverBulletIdx === idx) setDragOverBulletIdx(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleReorderBullets(draggedBulletIdx, idx);
                              setDraggedBulletIdx(null);
                              setDragOverBulletIdx(null);
                            }}
                            onDragEnd={() => {
                              setDraggedBulletIdx(null);
                              setDragOverBulletIdx(null);
                            }}
                          >
                            {isEditingThis ? (
                              <div ref={editingBulletCardRef} className="v2-bullet-edit-card">
                                <input
                                  type="text"
                                  className="field-input"
                                  placeholder="Bullet point title…"
                                  maxLength={200}
                                  autoFocus
                                  value={editingBulletTitle}
                                  onChange={(e) => {
                                    setEditingBulletTitle(e.target.value);
                                    if (bulletError) setBulletError('');
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      e.stopPropagation();
                                      handleCancelEditBullet();
                                    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                      e.preventDefault();
                                      handleCommitEditBullet();
                                    }
                                  }}
                                  aria-label="Edit bullet point title"
                                />
                                <textarea
                                  className="field-textarea v2-bullet-details-textarea"
                                  rows={3}
                                  placeholder="Detailed explanation (optional)…"
                                  maxLength={2000}
                                  value={editingBulletDetails}
                                  onChange={(e) => {
                                    setEditingBulletDetails(e.target.value);
                                    if (bulletError) setBulletError('');
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      e.stopPropagation();
                                      handleCancelEditBullet();
                                    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                                      e.preventDefault();
                                      handleCommitEditBullet();
                                    }
                                  }}
                                  aria-label="Edit bullet point details"
                                />
                                <div className="v2-bullet-edit-actions">
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={handleCancelEditBullet}
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={handleCommitEditBullet}
                                    disabled={!editingBulletTitle.trim()}
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className={`v2-bullet-row-wrap${isOwner ? ' is-owner' : ''}`}>
                                {isOwner && (
                                  <span
                                    className="v2-bullet-grip"
                                    aria-hidden="true"
                                    title={
                                      form.bulletPoints.length > 1 ? 'Drag to reorder' : undefined
                                    }
                                  >
                                    <GripVertical size={13} />
                                  </span>
                                )}
                                <details className="v2-bullet-details" open={isExpanded}>
                                  <summary
                                    className="v2-bullet-summary"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      handleToggleBulletExpand(bullet.id);
                                    }}
                                  >
                                    <ChevronRight
                                      size={14}
                                      className="v2-bullet-chevron"
                                      aria-hidden="true"
                                    />
                                    <span className="v2-bullet-dot" aria-hidden="true" />
                                    <span className="v2-bullet-title">{bullet.title}</span>
                                  </summary>
                                  <div className="v2-bullet-body">
                                    {bullet.details && bullet.details.trim() ? (
                                      <p className="v2-bullet-explanation">{bullet.details}</p>
                                    ) : (
                                      <p className="v2-bullet-explanation is-empty">
                                        No detailed explanation added.
                                      </p>
                                    )}
                                  </div>
                                </details>
                                {isOwner && (
                                  <div className="v2-bullet-actions">
                                    <button
                                      type="button"
                                      className="card-icon-btn"
                                      onClick={() => handleStartEditBullet(bullet)}
                                      aria-label={`Edit bullet point "${bullet.title}"`}
                                      title="Edit bullet point"
                                    >
                                      <Pencil size={12} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      className="card-icon-btn card-icon-btn--danger"
                                      onClick={() => handleDeleteBullet(bullet.id)}
                                      aria-label={`Delete bullet point "${bullet.title}"`}
                                      title="Delete bullet point"
                                    >
                                      <Trash2 size={12} aria-hidden="true" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="v2-comments-empty">
                      No bullet points yet.
                      {isOwner
                        ? ' Add key points with optional expandable details below.'
                        : ''}
                    </p>
                  )}

                  {isOwner && form.bulletPoints.length < MAX_BULLET_POINTS && (
                    <div className="v2-bullet-composer">
                      <div className="v2-inline-add">
                        <input
                          ref={bulletTitleInputRef}
                          type="text"
                          className="field-input"
                          placeholder="Add a bullet point… (Enter)"
                          maxLength={200}
                          value={bulletTitleDraft}
                          onChange={(e) => {
                            setBulletTitleDraft(e.target.value);
                            if (bulletError) setBulletError('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (!bulletDetailsDraft.trim()) {
                                handleAddBullet();
                              } else {
                                bulletDetailsInputRef.current?.focus();
                              }
                            }
                          }}
                          aria-label="New bullet point title"
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={handleAddBullet}
                          disabled={!bulletTitleDraft.trim()}
                        >
                          <Plus size={14} aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      </div>
                      <textarea
                        ref={bulletDetailsInputRef}
                        className="field-textarea v2-bullet-details-textarea"
                        rows={2}
                        placeholder="Detailed explanation (optional)… (Ctrl+Enter)"
                        maxLength={2000}
                        value={bulletDetailsDraft}
                        onChange={(e) => {
                          setBulletDetailsDraft(e.target.value);
                          if (bulletError) setBulletError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                            e.preventDefault();
                            handleAddBullet();
                          }
                        }}
                        aria-label="New bullet point details"
                      />
                      {bulletError && <p className="form-error v2-bullet-error">{bulletError}</p>}
                    </div>
                  )}
                  {bulletError &&
                    !(isOwner && form.bulletPoints.length < MAX_BULLET_POINTS) && (
                      <p className="form-error">{bulletError}</p>
                    )}
                </div>
              )}

              {/* TAB 4: CHECKLIST (dynamic full-height expansion before scrolling) */}
              {effectiveTab === 'checklist' && (
                <div
                  ref={(el) => {
                    sectionRefs.current.checklist = el;
                  }}
                  className={`v2-checklist-tab-container v2-jump-section${
                    highlightedSection === 'checklist' ? ' is-section-highlighted' : ''
                  }`}
                >
                  <div className="v2-checklist-progress">
                    <div className="v2-checklist-progress-header">
                      <span className="v2-checklist-progress-label">
                        {`${completedSubtaskCount} of ${draftSubtasks.length} completed`}
                      </span>
                      {draftSubtasks.length > 0 && (
                        <span className="v2-checklist-progress-pct">{checklistPct}%</span>
                      )}
                    </div>
                    <div className="v2-checklist-progress-bar" aria-hidden="true">
                      <div
                        className="v2-checklist-progress-fill"
                        style={{ width: `${checklistPct}%` }}
                      />
                    </div>
                  </div>

                  {draftSubtasks.length > 0 ? (
                    <ul className="v2-subtask-list">
                      {draftSubtasks.map((sub, idx) => {
                        const subKey = sub.id || sub.tempId;
                        const isEditingThis = editingSubtaskKey === subKey;
                        const canDragSub = isOwner && draftSubtasks.length > 1 && !isEditingThis;
                        return (
                          <li
                            key={subKey}
                            className={`v2-subtask-item${sub.isCompleted ? ' is-done' : ''}${
                              draggedSubtaskIdx === idx ? ' is-dragging' : ''
                            }${
                              dragOverSubtaskIdx === idx &&
                              draggedSubtaskIdx !== null &&
                              draggedSubtaskIdx !== idx
                                ? ' is-drag-over'
                                : ''
                            }`}
                            draggable={canDragSub}
                            onDragStart={(e) => {
                              if (!canDragSub) return;
                              setDraggedSubtaskIdx(idx);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(idx));
                            }}
                            onDragOver={(e) => {
                              if (draggedSubtaskIdx === null || draggedSubtaskIdx === idx) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverSubtaskIdx !== idx) setDragOverSubtaskIdx(idx);
                            }}
                            onDragLeave={() => {
                              if (dragOverSubtaskIdx === idx) setDragOverSubtaskIdx(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              handleReorderDraftSubtasks(draggedSubtaskIdx, idx);
                              setDraggedSubtaskIdx(null);
                              setDragOverSubtaskIdx(null);
                            }}
                            onDragEnd={() => {
                              setDraggedSubtaskIdx(null);
                              setDragOverSubtaskIdx(null);
                            }}
                          >
                            {isOwner && (
                              <span
                                className="v2-subtask-grip"
                                aria-hidden="true"
                                title={draftSubtasks.length > 1 ? 'Drag to reorder' : undefined}
                              >
                                <GripVertical size={13} />
                              </span>
                            )}
                            <input
                              type="checkbox"
                              checked={Boolean(sub.isCompleted)}
                              onChange={() => handleToggleSubtask(subKey)}
                              aria-label={`Toggle "${sub.title}"`}
                            />
                            {isEditingThis ? (
                              <input
                                type="text"
                                className="v2-subtask-inline-input"
                                value={editingSubtaskText}
                                maxLength={200}
                                autoFocus
                                onChange={(e) => setEditingSubtaskText(e.target.value)}
                                onBlur={handleCommitEditSubtask}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleCommitEditSubtask();
                                  } else if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    setEditingSubtaskKey(null);
                                    setEditingSubtaskText('');
                                  }
                                }}
                                aria-label="Edit checklist item"
                              />
                            ) : (
                              <button
                                type="button"
                                className={`v2-subtask-text-btn${isOwner ? ' is-editable' : ''}`}
                                onClick={() => {
                                  if (isOwner) handleStartEditSubtask(sub);
                                }}
                                title={isOwner ? 'Click to edit' : undefined}
                              >
                                {sub.title}
                              </button>
                            )}
                            {isOwner && (
                              <button
                                type="button"
                                className="card-icon-btn card-icon-btn--danger"
                                onClick={() => handleDeleteSubtask(subKey)}
                                aria-label={`Delete subtask "${sub.title}"`}
                              >
                                <Trash2 size={12} aria-hidden="true" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="v2-comments-empty">
                      No checklist items yet.
                      {isOwner ? ' Add one below to break down this task.' : ''}
                    </p>
                  )}

                  {isOwner && (
                    <div className="v2-inline-add">
                      <input
                        type="text"
                        className="field-input"
                        placeholder="Add a checklist item… (Enter)"
                        maxLength={200}
                        value={subtaskDraft}
                        onChange={(e) => setSubtaskDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSubtask();
                          }
                        }}
                        disabled={subtaskBusy}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleAddSubtask}
                        disabled={subtaskBusy || !subtaskDraft.trim()}
                      >
                        <Plus size={14} aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <p id={errorId} className="form-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            {showDiscardPrompt && (
              <div className="v2-discard-prompt" role="alertdialog" aria-label="Unsaved changes">
                <div className="v2-discard-prompt-copy">
                  <AlertTriangle size={15} className="v2-discard-prompt-icon" aria-hidden="true" />
                  <span className="v2-discard-prompt-text">
                    You have unsaved changes. Keep editing, save as a draft, or discard?
                  </span>
                </div>
                <div className="v2-discard-prompt-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowDiscardPrompt(false)}
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm v2-discard-draft-btn"
                    onClick={handleCloseKeepingDraft}
                  >
                    Keep as Draft
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={handleCloseDiscardingChanges}
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={requestCloseModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={
                  imageBusy ||
                  subtaskBusy ||
                  (editingTask ? !isDirty : !form.title.trim())
                }
              >
                {subtaskBusy
                  ? 'Saving…'
                  : !editingTask
                    ? 'Create Task'
                    : isOwner
                      ? 'Save Changes'
                      : 'Update Progress'}
              </button>
            </div>
          </form>

        {/* DEDICATED COMMENTS MODAL OVERLAY (independent of task draft/save flow) */}
        {commentsModalOpen && editingTaskId && (
          <div
            className="v2-comments-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Task comments"
            onClick={(e) => {
              if (e.target === e.currentTarget) setCommentsModalOpen(false);
            }}
          >
            <div className="v2-comments-dialog">
              <header className="v2-comments-dialog-header">
                <div className="v2-comments-dialog-title">
                  <MessageSquare size={15} aria-hidden="true" />
                  <span>Comments</span>
                  <span className="v2-tab-count">{comments.length}</span>
                </div>
                <button
                  type="button"
                  className="card-icon-btn"
                  onClick={() => setCommentsModalOpen(false)}
                  aria-label="Close comments"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </header>

              <div ref={commentsBodyRef} className="v2-comments-dialog-body">
                {editingTask?.collaboratorNote?.trim() && (
                  <div className="v2-comments-pinned" role="note">
                    <div className="v2-comments-pinned-header">
                      <StickyNote size={13} aria-hidden="true" />
                      <span>
                        Pinned Collaborator Note
                        {editingTask.assigneeName ? ` · ${editingTask.assigneeName}` : ''}
                      </span>
                    </div>
                    <p className="v2-comments-pinned-body">{editingTask.collaboratorNote.trim()}</p>
                  </div>
                )}

                {commentsLoading ? (
                  <p className="v2-comments-empty">Loading comments…</p>
                ) : comments.length === 0 ? (
                  <p className="v2-comments-empty">
                    No comments yet. Start a discussion with your team below.
                  </p>
                ) : (
                  <ul ref={commentsListRef} className="v2-comments-list">
                    {comments.map((c) => {
                      const isOwn = Boolean(currentUserId && c.authorId === currentUserId);
                      const canDelete = isOwner || isOwn;
                      const authorEmailKey = (c.authorEmail || '').trim().toLowerCase();
                      const authorAvatarUrl = authorEmailKey
                        ? profilesByEmail[authorEmailKey] || ''
                        : '';
                      return (
                        <li key={c.id} className={`v2-comment-row${isOwn ? ' is-own' : ''}`}>
                          <span className="v2-comment-avatar" aria-hidden="true">
                            {authorAvatarUrl ? (
                              <img src={authorAvatarUrl} alt="" />
                            ) : (
                              getAuthorInitials(c.authorEmail)
                            )}
                          </span>
                          <div className={`v2-comment-item${isOwn ? ' is-own' : ''}`}>
                            <div className="v2-comment-header">
                              <span className="v2-comment-author">{c.authorEmail}</span>
                              {isOwn && <span className="v2-comment-you">you</span>}
                              <span className="v2-comment-time">
                                {formatCommentTime(c.createdAt)}
                              </span>
                              {canDelete && (
                                <button
                                  type="button"
                                  className="card-icon-btn card-icon-btn--danger v2-comment-delete-btn"
                                  onClick={() => handleDeleteComment(c.id)}
                                  aria-label="Delete comment"
                                  title="Delete comment"
                                >
                                  <Trash2 size={12} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                            <p className="v2-comment-body">{c.body}</p>
                          </div>
                        </li>
                      );
                    })}
                    <li
                      ref={commentsEndRef}
                      style={{ height: 0, margin: 0, padding: 0, flexShrink: 0 }}
                      aria-hidden="true"
                    />
                  </ul>
                )}
              </div>

              <div className="v2-comment-composer">
                <input
                  type="text"
                  className="field-input"
                  placeholder="Write a comment… (Press Enter to post)"
                  maxLength={2000}
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handlePostComment();
                    }
                  }}
                  disabled={commentBusy}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handlePostComment}
                  disabled={commentBusy || !commentDraft.trim()}
                  aria-label="Post comment"
                >
                  <Send size={13} aria-hidden="true" />
                  <span>Post</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {lightboxItem && (
        <div
          className="v2-lightbox"
          role="dialog"
          aria-label="Image preview"
          onClick={() => setLightboxItem(null)}
        >
          <button
            type="button"
            className="v2-lightbox-download"
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadImage(lightboxItem.url, lightboxItem.name);
            }}
            aria-label={`Download ${lightboxItem.name || 'image'}`}
            title="Download image"
          >
            <Download size={16} aria-hidden="true" />
            <span>Download</span>
          </button>
          <button
            type="button"
            className="v2-lightbox-close"
            onClick={() => setLightboxItem(null)}
            aria-label="Close image preview"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <img
            src={lightboxItem.url}
            alt={lightboxItem.name || 'Full size preview'}
            className="v2-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
      </dialog>

      <ImageCropperModal
        isOpen={Boolean(isOpen && activeCropFile)}
        file={activeCropFile}
        mode="task"
        queueIndex={cropQueueIndex}
        queueTotal={cropTotal}
        busy={cropBusy}
        onConfirm={handleImageCropConfirm}
        onCancel={handleImageCropCancel}
      />
    </>
  );
}
