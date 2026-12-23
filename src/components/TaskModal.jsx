import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckSquare,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  Repeat,
  Send,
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
  toggleSubtask,
  uploadTaskImage,
} from '../services/v2Api';
import { addDaysISO, getTodayISO } from '../utils/dates';
import { formatFileSize } from '../utils/imageOptimize';
import CustomSelect from './CustomSelect';
import DatePicker from './DatePicker';
import ImageCropperModal from './ImageCropperModal';

const PRESET_TAGS = ['bug', 'feature', 'urgent', 'design', 'backend', 'docs'];
const MAX_TAGS = 8;
const MAX_LINKS = 5;
const MAX_IMAGES = 3;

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
  defaultStatus,
  defaultProjectId = '',
  ownedProjects = [],
  collaborators = [],
  profilesByEmail = {},
  isOwner = true,
  currentUserId = null,
  subtasks = [],
  onSubtasksChanged,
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
  const [error, setError] = useState('');

  // Tags input
  const [tagDraft, setTagDraft] = useState('');

  // Links input
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  // Subtasks
  const [localSubtasks, setLocalSubtasks] = useState([]);
  const [pendingSubtasks, setPendingSubtasks] = useState([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [subtaskBusy, setSubtaskBusy] = useState(false);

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

  // Comments
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  const editingTaskId = editingTask?.id || null;

  // Sync dialog open/close and reset draft state
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      const nextForm = createInitialForm(
        editingTask,
        defaultStatus,
        defaultProjectId,
        templateDraft,
      );
      setForm(nextForm);
      setInitialSnapshot(serializeFormSnapshot(nextForm));
      setActiveTab('overview');
      setRemovedImagePaths([]);
      sessionUploadedPathsRef.current = [];
      setError('');
      setTagDraft('');
      setLinkTitle('');
      setLinkUrl('');
      setLinkError('');
      setSubtaskDraft('');
      setImageError('');
      setLightboxItem(null);
      setCropState({ queue: [], total: 0 });
      setCropBusy(false);
      setCommentDraft('');
      setPendingSubtasks(
        !editingTask && Array.isArray(templateDraft?.checklist)
          ? templateDraft.checklist.map((item) => String(item || '').trim()).filter(Boolean)
          : [],
      );
      pendingImagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      pendingImagesRef.current = [];
      setPendingImages([]);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, editingTask, defaultStatus, defaultProjectId, templateDraft]);

  // Revoke object URLs on unmount only
  useEffect(() => {
    return () => {
      pendingImagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      pendingImagesRef.current = [];
    };
  }, []);

  // Sync live subtasks prop when editing an existing task
  useEffect(() => {
    if (editingTaskId) {
      setLocalSubtasks(subtasks);
    } else {
      setLocalSubtasks([]);
    }
  }, [editingTaskId, subtasks]);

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
        if (!cancelled) setComments(rows);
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

    const channel = supabase
      .channel(`task-comments-${editingTaskId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'task_comments',
          filter: `task_id=eq.${editingTaskId}`,
        },
        (payload) => {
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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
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
      if (cropQueue.length > 0) {
        pressedOutside = false;
        return;
      }
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (cropQueue.length === 0 && pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [cropQueue.length]);

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    setLightboxItem(null);
    setCropState({ queue: [], total: 0 });
    setCropBusy(false);
    if (sessionUploadedPathsRef.current.length > 0) {
      const orphanedPaths = [...sessionUploadedPathsRef.current];
      sessionUploadedPathsRef.current = [];
      deleteTaskImages(orphanedPaths).catch(() => {
        // Non-blocking storage cleanup for unsaved uploads.
      });
    }
    pendingImagesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    pendingImagesRef.current = [];
    setPendingImages([]);
    onClose();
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
    const clean = String(rawTag || '').trim().replace(/^#/, '').slice(0, 32);
    if (!clean) return;
    setForm((prev) => {
      if (prev.tags.length >= MAX_TAGS) return prev;
      if (prev.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) return prev;
      return { ...prev, tags: [...prev.tags, clean] };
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

  // ---------- Reference Links ----------
  const handleAddLink = () => {
    if (!isOwner) return;
    setLinkError('');
    if (form.links.length >= MAX_LINKS) {
      setLinkError(`Maximum ${MAX_LINKS} links per task.`);
      return;
    }
    let cleanUrl = linkUrl.trim();
    if (!cleanUrl) {
      setLinkError('Please enter a URL.');
      return;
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
      setLinkError('Please enter a valid http:// or https:// URL.');
      return;
    }
    const cleanTitle =
      linkTitle.trim().slice(0, 80) || cleanUrl.replace(/^https?:\/\//i, '').slice(0, 50);

    setForm((prev) => ({
      ...prev,
      links: [...prev.links, { title: cleanTitle, url: cleanUrl.slice(0, 500) }],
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

  // ---------- Subtasks ----------
  const handleAddSubtask = async () => {
    if (!isOwner) return;
    const trimmed = subtaskDraft.trim();
    if (!trimmed) return;

    if (!editingTaskId) {
      setPendingSubtasks((prev) => [...prev, trimmed.slice(0, 200)]);
      setSubtaskDraft('');
      return;
    }

    if (subtaskBusy) return;
    setSubtaskBusy(true);
    try {
      const maxPos = localSubtasks.reduce(
        (max, item) =>
          typeof item.position === 'number' && item.position > max ? item.position : max,
        0,
      );
      const created = await createSubtask(editingTaskId, trimmed, maxPos + 1000);
      const next = [...localSubtasks, created];
      setLocalSubtasks(next);
      onSubtasksChanged?.(editingTaskId, next);
      setSubtaskDraft('');
    } catch (err) {
      setError(err?.message || 'Could not add subtask.');
    } finally {
      setSubtaskBusy(false);
    }
  };

  const handleToggleSubtask = async (subtask) => {
    if (!editingTaskId) return;
    const nextCompleted = !subtask.isCompleted;
    const optimistic = localSubtasks.map((s) =>
      s.id === subtask.id ? { ...s, isCompleted: nextCompleted } : s,
    );
    setLocalSubtasks(optimistic);
    onSubtasksChanged?.(editingTaskId, optimistic);

    try {
      const saved = await toggleSubtask(subtask.id, nextCompleted);
      const synced = optimistic.map((s) => (s.id === saved.id ? saved : s));
      setLocalSubtasks(synced);
      onSubtasksChanged?.(editingTaskId, synced);
    } catch (err) {
      setLocalSubtasks(localSubtasks);
      onSubtasksChanged?.(editingTaskId, localSubtasks);
      setError(err?.message || 'Could not update subtask.');
    }
  };

  const handleDeleteSubtask = async (subtaskId) => {
    if (!isOwner || !editingTaskId) return;
    const prevList = localSubtasks;
    const next = prevList.filter((s) => s.id !== subtaskId);
    setLocalSubtasks(next);
    onSubtasksChanged?.(editingTaskId, next);

    try {
      await deleteSubtask(subtaskId);
    } catch (err) {
      setLocalSubtasks(prevList);
      onSubtasksChanged?.(editingTaskId, prevList);
      setError(err?.message || 'Could not delete subtask.');
    }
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
      setComments((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setCommentDraft('');
    } catch (err) {
      setError(err?.message || 'Failed to post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    const prev = comments;
    setComments((list) => list.filter((c) => c.id !== commentId));
    try {
      await deleteComment(commentId);
    } catch (err) {
      setComments(prev);
      setError(err?.message || 'Failed to delete comment.');
    }
  };

  const isDirty = useMemo(() => {
    if (!editingTask) return true;
    return (
      serializeFormSnapshot(form) !== initialSnapshot ||
      pendingImages.length > 0 ||
      removedImagePaths.length > 0
    );
  }, [editingTask, form, initialSnapshot, pendingImages.length, removedImagePaths.length]);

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

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isOwner && editingTask) {
      onSave({
        id: editingTask.id,
        status: form.status,
        collaboratorNote: form.collaboratorNote.trim(),
        isBlocked: Boolean(form.isBlocked),
        blockedReason: form.isBlocked ? form.blockedReason.trim() : '',
        isCollaboratorUpdate: true,
      });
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

    if (removedImagePaths.length > 0) {
      const pathsToDelete = [...removedImagePaths];
      setRemovedImagePaths([]);
      deleteTaskImages(pathsToDelete).catch(() => {
        // Non-blocking storage cleanup.
      });
    }
    sessionUploadedPathsRef.current = [];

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
      tags: form.tags,
      isBlocked: Boolean(form.isBlocked),
      blockedReason: form.isBlocked ? form.blockedReason.trim() : '',
      recurrenceRule: form.recurrenceRule || '',
      links: form.links,
      images: form.images,
      initialSubtasks: !editingTask ? pendingSubtasks : undefined,
      pendingImageFiles: !editingTask ? pendingImages.map((p) => p.file) : undefined,
    });
  };

  const completedSubtaskCount = localSubtasks.filter((s) => s.isCompleted).length;
  const checklistTotal = editingTaskId ? localSubtasks.length : pendingSubtasks.length;
  const checklistPct =
    editingTaskId && localSubtasks.length > 0
      ? Math.round((completedSubtaskCount / localSubtasks.length) * 100)
      : 0;

  const mediaTotalCount = totalImagesCount + form.links.length;
  const effectiveTab = !editingTaskId && activeTab === 'comments' ? 'overview' : activeTab;
  const isFormTab =
    effectiveTab === 'overview' || effectiveTab === 'plan' || effectiveTab === 'media';
  const activeCropFile = cropQueue[0] || null;
  const cropQueueIndex = cropTotal > 0 ? Math.max(1, cropTotal - cropQueue.length + 1) : 1;

  return (
    <>
      <dialog
        ref={dialogRef}
        className="task-modal v2-task-modal v2-task-modal--fixed"
        aria-labelledby={titleId}
        closedby={cropQueue.length > 0 ? 'none' : 'any'}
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
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {/* 5 Clean, Breathable Tabs */}
        <nav className="v2-modal-tabs" role="tablist" aria-label="Task sections">
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'overview'}
            className={`v2-modal-tab${effectiveTab === 'overview' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <FileText size={14} aria-hidden="true" />
            <span>Overview</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'plan'}
            className={`v2-modal-tab${effectiveTab === 'plan' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('plan')}
          >
            <Users size={14} aria-hidden="true" />
            <span>People &amp; Plan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'checklist'}
            className={`v2-modal-tab${effectiveTab === 'checklist' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('checklist')}
          >
            <CheckSquare size={14} aria-hidden="true" />
            <span>Checklist</span>
            <span className="v2-tab-count">
              {editingTaskId ? `${completedSubtaskCount}/${localSubtasks.length}` : checklistTotal}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'media'}
            className={`v2-modal-tab${effectiveTab === 'media' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('media')}
          >
            <ImageIcon size={14} aria-hidden="true" />
            <span>Media &amp; Links</span>
            <span className="v2-tab-count">{mediaTotalCount}</span>
          </button>

          {editingTaskId && (
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'comments'}
              className={`v2-modal-tab${effectiveTab === 'comments' ? ' is-active' : ''}`}
              onClick={() => setActiveTab('comments')}
            >
              <MessageSquare size={14} aria-hidden="true" />
              <span>Comments</span>
              <span className="v2-tab-count">{comments.length}</span>
            </button>
          )}
        </nav>

        {/* FORM TABS: Overview, People & Plan, Media & Links */}
        {isFormTab && (
          <form className="v2-modal-details-form" onSubmit={handleSubmit} noValidate>
            <div className="modal-body v2-modal-body">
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

                  <div className="field">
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
                      autoFocus={isOwner}
                      aria-describedby={error ? errorId : undefined}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor={notesInputId} className="field-label">
                      {isOwner ? 'Notes' : 'Owner Instructions'}{' '}
                      <span className="optional-mark">(optional)</span>
                    </label>
                    <textarea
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
                    <div className="field">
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

                    <div className="field">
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
                </>
              )}

              {/* TAB 2: PEOPLE & PLAN */}
              {effectiveTab === 'plan' && (
                <>
                  {isOwner && ownedProjects.length > 1 && (
                    <div className="field">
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
                      <div className="field">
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

                      <div className="field">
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
                      <div className="v2-readonly-meta">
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
                  <div className={`v2-blocked-box${form.isBlocked ? ' is-blocked' : ''}`}>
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
                    <div className="field">
                      <div className="field-label">
                        <Tag size={13} aria-hidden="true" />
                        <span>Tags</span>
                        <span className="v2-badge-pill">
                          {form.tags.length}/{MAX_TAGS}
                        </span>
                      </div>

                      {form.tags.length > 0 && (
                        <div className="v2-tag-list">
                          {form.tags.map((tag) => (
                            <span key={tag} className="v2-tag-pill">
                              #{tag}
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
                    <div className="field">
                      <label htmlFor={collabNoteInputId} className="field-label field-label--collab">
                        <MessageSquare size={13} aria-hidden="true" />
                        <span>Collaborator Note</span>
                        <span className="optional-mark">(visible to owner)</span>
                      </label>
                      <textarea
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
                    <div className="collab-note-readonly" role="note">
                      <div className="collab-note-readonly-header">
                        <MessageSquare size={13} aria-hidden="true" />
                        <span>
                          Collaborator Note
                          {editingTask.assigneeName ? ` from ${editingTask.assigneeName}` : ''}
                        </span>
                      </div>
                      <p className="collab-note-readonly-body">
                        {editingTask.collaboratorNote.trim()}
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* TAB 4: MEDIA & LINKS */}
              {effectiveTab === 'media' && (
                <>
                  {/* Task Images */}
                  <div className="field">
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
                  <div className="field">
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
                          type="url"
                          className="field-input"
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
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={handleAddLink}
                          disabled={!linkUrl.trim()}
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

              {error && (
                <p id={errorId} className="form-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => dialogRef.current?.close()}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={imageBusy || (Boolean(editingTask) && !isDirty)}
              >
                {!editingTask ? 'Create Task' : isOwner ? 'Save Changes' : 'Update Progress'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: CHECKLIST (OUTSIDE <form> — instant save) */}
        {effectiveTab === 'checklist' && (
          <div
            className="v2-modal-tab-panel v2-modal-tab-shell"
            role="tabpanel"
            aria-label="Checklist"
          >
            <div className="modal-body v2-modal-body">
              <div className="v2-checklist-progress">
                <div className="v2-checklist-progress-header">
                  <span className="v2-checklist-progress-label">
                    {editingTaskId
                      ? `${completedSubtaskCount} of ${localSubtasks.length} completed`
                      : `${pendingSubtasks.length} ${
                          pendingSubtasks.length === 1 ? 'item' : 'items'
                        } queued`}
                  </span>
                  {editingTaskId && localSubtasks.length > 0 && (
                    <span className="v2-checklist-progress-pct">{checklistPct}%</span>
                  )}
                </div>
                {editingTaskId && (
                  <div className="v2-checklist-progress-bar" aria-hidden="true">
                    <div
                      className="v2-checklist-progress-fill"
                      style={{ width: `${checklistPct}%` }}
                    />
                  </div>
                )}
              </div>

              {editingTaskId ? (
                localSubtasks.length > 0 ? (
                  <ul className="v2-subtask-list">
                    {localSubtasks.map((sub) => (
                      <li
                        key={sub.id}
                        className={`v2-subtask-item${sub.isCompleted ? ' is-done' : ''}`}
                      >
                        <label className="v2-subtask-label">
                          <input
                            type="checkbox"
                            checked={sub.isCompleted}
                            onChange={() => handleToggleSubtask(sub)}
                          />
                          <span>{sub.title}</span>
                        </label>
                        {isOwner && (
                          <button
                            type="button"
                            className="card-icon-btn card-icon-btn--danger"
                            onClick={() => handleDeleteSubtask(sub.id)}
                            aria-label={`Delete subtask "${sub.title}"`}
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="v2-comments-empty">
                    No checklist items yet.
                    {isOwner ? ' Add one below to break down this task.' : ''}
                  </p>
                )
              ) : pendingSubtasks.length > 0 ? (
                <ul className="v2-subtask-list">
                  {pendingSubtasks.map((item, idx) => (
                    <li key={`${item}-${idx}`} className="v2-subtask-item">
                      <span className="v2-subtask-label">{item}</span>
                      <button
                        type="button"
                        className="card-icon-btn card-icon-btn--danger"
                        onClick={() =>
                          setPendingSubtasks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove "${item}"`}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="v2-comments-empty">
                  Add checklist items to be created alongside this task.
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

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="v2-autosave-footer">
              <span className="v2-autosave-status">
                <span className="v2-autosave-dot" aria-hidden="true" />
                <span>
                  {editingTaskId
                    ? 'Checklist saves automatically'
                    : 'Items save when you create this task'}
                </span>
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => dialogRef.current?.close()}
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* TAB 5: COMMENTS (OUTSIDE <form> — instant save, existing tasks only) */}
        {effectiveTab === 'comments' && editingTaskId && (
          <div
            className="v2-modal-tab-panel v2-modal-tab-shell"
            role="tabpanel"
            aria-label="Comments"
          >
            <div className="modal-body v2-modal-body v2-comments-tab-body">
              {editingTask?.collaboratorNote?.trim() && (
                <div className="v2-comments-pinned" role="note">
                  <div className="v2-comments-pinned-header">
                    <MessageSquare size={13} aria-hidden="true" />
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
                <ul className="v2-comments-list">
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
                </ul>
              )}

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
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

            <div className="v2-autosave-footer">
              <span className="v2-autosave-status">
                <span className="v2-autosave-dot" aria-hidden="true" />
                <span>Comments save automatically</span>
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => dialogRef.current?.close()}
              >
                Close
              </button>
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
