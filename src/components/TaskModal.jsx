import { useEffect, useId, useRef, useState } from 'react';
import {
  Ban,
  CheckSquare,
  ExternalLink,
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

const PRESET_TAGS = ['bug', 'feature', 'urgent', 'design', 'backend', 'docs'];
const MAX_TAGS = 8;
const MAX_LINKS = 5;
const MAX_IMAGES = 3;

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

export default function TaskModal({
  isOpen,
  editingTask,
  templateDraft = null,
  defaultStatus,
  defaultProjectId = '',
  ownedProjects = [],
  collaborators = [],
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

  // Images + lightbox
  const [imageUrls, setImageUrls] = useState({});
  const [pendingImages, setPendingImages] = useState([]);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState('');
  const [isDragOverImages, setIsDragOverImages] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState(null);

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
      setForm(createInitialForm(editingTask, defaultStatus, defaultProjectId, templateDraft));
      setError('');
      setTagDraft('');
      setLinkTitle('');
      setLinkUrl('');
      setLinkError('');
      setSubtaskDraft('');
      setImageError('');
      setLightboxUrl(null);
      setCommentDraft('');
      setPendingSubtasks(
        !editingTask && Array.isArray(templateDraft?.checklist)
          ? templateDraft.checklist.map((item) => String(item || '').trim()).filter(Boolean)
          : [],
      );
      setPendingImages((prev) => {
        prev.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        return [];
      });
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, editingTask, defaultStatus, defaultProjectId, templateDraft]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      pendingImages.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [pendingImages]);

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
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isOutside(event)) {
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
  }, []);

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    setLightboxUrl(null);
    onClose();
  };

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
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
        (max, item) => (typeof item.position === 'number' && item.position > max ? item.position : max),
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

  const handleImageFiles = async (fileList) => {
    if (!isOwner || !fileList || fileList.length === 0) return;
    setImageError('');

    const imageFiles = Array.from(fileList).filter((f) => f && f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      setImageError('Please select valid image files (PNG, JPEG, WebP, GIF).');
      return;
    }

    const remaining = MAX_IMAGES - totalImagesCount;
    if (remaining <= 0) {
      setImageError(`Maximum ${MAX_IMAGES} images per task.`);
      return;
    }

    const toProcess = imageFiles.slice(0, remaining);

    if (!editingTaskId) {
      const queued = toProcess.map((file) => ({
        id: `${Date.now()}-${Math.random()}`,
        file,
        name: file.name || 'pasted-image.png',
        size: file.size || 0,
        previewUrl: URL.createObjectURL(file),
      }));
      setPendingImages((prev) => [...prev, ...queued]);
      return;
    }

    setImageBusy(true);
    try {
      const uploaded = [];
      for (const file of toProcess) {
        const meta = await uploadTaskImage(editingTaskId, file);
        uploaded.push(meta);
      }
      if (uploaded.length > 0) {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploaded].slice(0, MAX_IMAGES),
        }));
      }
    } catch (err) {
      setImageError(err?.message || 'Failed to upload image.');
    } finally {
      setImageBusy(false);
    }
  };

  const handleRemoveSavedImage = async (img) => {
    if (!isOwner) return;
    setImageError('');
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((item) => item.path !== img.path),
    }));
    try {
      await deleteTaskImages([img.path]);
    } catch {
      // Non-blocking: reference is removed on save.
    }
  };

  const handleRemovePendingImage = (id) => {
    setPendingImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleModalPaste = (event) => {
    if (!isOwner) return;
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

  const prevAssignee = (editingTask?.assigneeEmail || '').trim().toLowerCase();
  const nextAssignee = form.assigneeEmail.trim().toLowerCase();
  const willTriggerAssignEmail =
    isOwner && Boolean(nextAssignee) && (!editingTask || nextAssignee !== prevAssignee);

  const selectedCollab = collaborators.find((c) => c.email.toLowerCase() === nextAssignee);
  const selectedAssigneeLabel = selectedCollab?.name || editingTask?.assigneeName || nextAssignee;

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
      setError('Please enter a task title.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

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

  return (
    <dialog
      ref={dialogRef}
      className="task-modal v2-task-modal"
      aria-labelledby={titleId}
      closedby="any"
      onClose={handleDialogClose}
      onPaste={handleModalPaste}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-header">
          <h1 id={titleId} className="modal-title">
            {!editingTask ? 'New Task' : isOwner ? 'Edit Task' : 'Assigned Task'}
          </h1>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body v2-modal-body">
          {!isOwner && editingTask && (
            <div className="modal-role-banner" role="note">
              <Lock size={14} aria-hidden="true" />
              <span>
                Assigned to you. You can update <strong>Status</strong>,{' '}
                <strong>Blocked</strong> state, toggle <strong>Checklist</strong> items, leave a{' '}
                <strong>Collaborator Note</strong>, and post <strong>Comments</strong>.
              </span>
            </div>
          )}

          <div className="v2-modal-grid">
            {/* LEFT COLUMN: Core Task Content, Checklist, Attachments & Comments */}
            <div className="v2-modal-col-main">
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
                  rows={2}
                  placeholder={isOwner ? 'Add context or details...' : 'No instructions provided.'}
                  value={form.notes}
                  onChange={handleChange('notes')}
                  disabled={!isOwner}
                />
              </div>

              {/* Checklists / Subtasks */}
              <div className="field v2-modal-section">
                <div className="v2-section-header">
                  <span className="field-label">
                    <CheckSquare size={13} aria-hidden="true" />
                    <span>Checklist</span>
                    {editingTaskId && localSubtasks.length > 0 && (
                      <span className="optional-mark">
                        ({completedSubtaskCount}/{localSubtasks.length})
                      </span>
                    )}
                  </span>
                </div>

                {editingTaskId ? (
                  localSubtasks.length > 0 && (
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
                  )
                ) : (
                  pendingSubtasks.length > 0 && (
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
                  )
                )}

                {isOwner && (
                  <div className="v2-inline-add">
                    <input
                      type="text"
                      className="field-input"
                      placeholder="Add a checklist item…"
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
                      className="btn btn-ghost btn-sm"
                      onClick={handleAddSubtask}
                      disabled={subtaskBusy || !subtaskDraft.trim()}
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Task Images */}
              {(isOwner || form.images.length > 0) && (
                <div className="field v2-modal-section">
                  <span className="field-label">
                    <ImageIcon size={13} aria-hidden="true" />
                    <span>Images</span>
                    <span className="optional-mark">
                      ({totalImagesCount}/{MAX_IMAGES})
                    </span>
                  </span>

                  {(form.images.length > 0 || pendingImages.length > 0) && (
                    <div className="v2-image-grid">
                      {form.images.map((img) => {
                        const signedUrl = imageUrls[img.path];
                        return (
                          <div key={img.path} className="v2-image-thumb">
                            {signedUrl ? (
                              <button
                                type="button"
                                className="v2-image-thumb-btn"
                                onClick={() => setLightboxUrl(signedUrl)}
                                title={`View ${img.name || 'image'}`}
                              >
                                <img src={signedUrl} alt={img.name || 'Task attachment'} />
                              </button>
                            ) : (
                              <div className="v2-image-thumb-placeholder">Loading…</div>
                            )}
                            {isOwner && (
                              <button
                                type="button"
                                className="v2-image-remove-btn"
                                onClick={() => handleRemoveSavedImage(img)}
                                aria-label={`Remove ${img.name || 'image'}`}
                              >
                                <X size={12} aria-hidden="true" />
                              </button>
                            )}
                            <span className="v2-image-meta">
                              {img.size ? formatFileSize(img.size) : img.name}
                            </span>
                          </div>
                        );
                      })}

                      {pendingImages.map((item) => (
                        <div key={item.id} className="v2-image-thumb">
                          <button
                            type="button"
                            className="v2-image-thumb-btn"
                            onClick={() => setLightboxUrl(item.previewUrl)}
                            title={`Preview ${item.name}`}
                          >
                            <img src={item.previewUrl} alt={item.name} />
                          </button>
                          <button
                            type="button"
                            className="v2-image-remove-btn"
                            onClick={() => handleRemovePendingImage(item.id)}
                            aria-label={`Remove ${item.name}`}
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                          <span className="v2-image-meta">{formatFileSize(item.size)}</span>
                        </div>
                      ))}
                    </div>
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
              )}

              {/* Reference Links */}
              {(isOwner || form.links.length > 0) && (
                <div className="field v2-modal-section">
                  <span className="field-label">
                    <Link2 size={13} aria-hidden="true" />
                    <span>Reference Links</span>
                    <span className="optional-mark">
                      ({form.links.length}/{MAX_LINKS})
                    </span>
                  </span>

                  {form.links.length > 0 && (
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
              )}

              {/* Threaded Comments (existing tasks) */}
              {editingTaskId && (
                <div className="field v2-modal-section v2-comments-section">
                  <span className="field-label">
                    <MessageSquare size={13} aria-hidden="true" />
                    <span>Comments</span>
                    {comments.length > 0 && (
                      <span className="optional-mark">({comments.length})</span>
                    )}
                  </span>

                  {commentsLoading ? (
                    <p className="v2-comments-empty">Loading comments…</p>
                  ) : comments.length === 0 ? (
                    <p className="v2-comments-empty">No comments yet.</p>
                  ) : (
                    <ul className="v2-comments-list">
                      {comments.map((c) => {
                        const canDelete = isOwner || (currentUserId && c.authorId === currentUserId);
                        return (
                          <li key={c.id} className="v2-comment-item">
                            <div className="v2-comment-header">
                              <span className="v2-comment-author">{c.authorEmail}</span>
                              <span className="v2-comment-time">
                                {formatCommentTime(c.createdAt)}
                              </span>
                              {canDelete && (
                                <button
                                  type="button"
                                  className="card-icon-btn card-icon-btn--danger"
                                  onClick={() => handleDeleteComment(c.id)}
                                  aria-label="Delete comment"
                                  title="Delete comment"
                                >
                                  <Trash2 size={12} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                            <p className="v2-comment-body">{c.body}</p>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="v2-inline-add">
                    <input
                      type="text"
                      className="field-input"
                      placeholder="Write a comment…"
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
                      className="btn btn-ghost btn-sm"
                      onClick={handlePostComment}
                      disabled={commentBusy || !commentDraft.trim()}
                      aria-label="Post comment"
                    >
                      <Send size={13} aria-hidden="true" />
                      <span>Post</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Metadata, Schedule, Assignment, Blocker & Tags */}
            <aside className="v2-modal-col-side">
              <div className="field-row">
                <div className="field">
                  <label htmlFor={statusId} className="field-label">
                    Status
                  </label>
                  <select
                    id={statusId}
                    className="field-select"
                    value={form.status}
                    onChange={handleChange('status')}
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor={priorityId} className="field-label">
                    Priority
                  </label>
                  <select
                    id={priorityId}
                    className="field-select"
                    value={form.priority}
                    onChange={handleChange('priority')}
                    disabled={!isOwner}
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor={startDateId} className="field-label">
                    Start Date
                  </label>
                  <input
                    id={startDateId}
                    type="date"
                    className="field-input"
                    value={form.startDate}
                    onChange={handleChange('startDate')}
                    disabled={!isOwner}
                  />
                </div>

                <div className="field">
                  <label htmlFor={endDateId} className="field-label">
                    End Date
                  </label>
                  <input
                    id={endDateId}
                    type="date"
                    className="field-input"
                    value={form.endDate}
                    min={form.startDate || undefined}
                    onChange={handleChange('endDate')}
                    disabled={!isOwner}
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

              {isOwner ? (
                <div className={ownedProjects.length > 1 ? 'field-row' : undefined}>
                  {ownedProjects.length > 1 && (
                    <div className="field">
                      <label htmlFor={projectSelectId} className="field-label">
                        Project
                      </label>
                      <select
                        id={projectSelectId}
                        className="field-select"
                        value={form.projectId}
                        onChange={handleChange('projectId')}
                      >
                        {ownedProjects.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="field">
                    <label htmlFor={recurrenceId} className="field-label">
                      <Repeat size={13} aria-hidden="true" />
                      <span>Recurrence</span>
                    </label>
                    <select
                      id={recurrenceId}
                      className="field-select"
                      value={form.recurrenceRule}
                      onChange={handleChange('recurrenceRule')}
                    >
                      {RECURRENCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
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

              {isOwner && (
                <div className="field">
                  <label htmlFor={assigneeId} className="field-label">
                    Assign To <span className="optional-mark">(optional)</span>
                  </label>
                  <select
                    id={assigneeId}
                    className="field-select"
                    value={form.assigneeEmail}
                    onChange={handleChange('assigneeEmail')}
                  >
                    <option value="">Unassigned (Me)</option>
                    {collaborators.map((collab) => (
                      <option key={collab.id} value={collab.email}>
                        {collab.name} ({collab.email})
                      </option>
                    ))}
                    {form.assigneeEmail &&
                      !collaborators.some(
                        (c) => c.email.toLowerCase() === form.assigneeEmail.toLowerCase(),
                      ) && (
                        <option value={form.assigneeEmail}>
                          {editingTask?.assigneeName || form.assigneeEmail} ({form.assigneeEmail})
                        </option>
                      )}
                  </select>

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
                </div>
              )}

              {/* Blocked toggle + reason (editable by BOTH owner AND collaborator) */}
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

              {/* Tags / Labels */}
              {(isOwner || form.tags.length > 0) && (
                <div className="field v2-modal-section">
                  <span className="field-label">
                    <Tag size={13} aria-hidden="true" />
                    <span>Tags</span>
                    <span className="optional-mark">
                      ({form.tags.length}/{MAX_TAGS})
                    </span>
                  </span>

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

              {!isOwner && editingTask && (
                <div className="field v2-modal-section">
                  <label htmlFor={collabNoteInputId} className="field-label field-label--collab">
                    <MessageSquare size={13} aria-hidden="true" />
                    <span>Collaborator Note</span>
                    <span className="optional-mark">(visible to owner)</span>
                  </label>
                  <textarea
                    id={collabNoteInputId}
                    className="field-textarea"
                    rows={2}
                    placeholder="Share a quick progress update, blocker, or completion note..."
                    value={form.collaboratorNote}
                    onChange={handleChange('collaboratorNote')}
                    autoFocus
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
                  <p className="collab-note-readonly-body">{editingTask.collaboratorNote.trim()}</p>
                </div>
              )}
            </aside>
          </div>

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
          <button type="submit" className="btn btn-primary" disabled={imageBusy}>
            {!editingTask ? 'Create Task' : isOwner ? 'Save Changes' : 'Update Progress'}
          </button>
        </div>
      </form>

      {lightboxUrl && (
        <div
          className="v2-lightbox"
          role="dialog"
          aria-label="Image preview"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            className="v2-lightbox-close"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close image preview"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full size preview"
            className="v2-lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </dialog>
  );
}
