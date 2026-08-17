"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";

type MediaType = "image" | "video";
type MediaItem = { id: string; url: string; type: MediaType };
type Exercise = { id: string; name: string; sets: string; reps: string; completed: boolean; description?: string; media?: MediaItem[]; mediaUrl?: string; mediaType?: MediaType };
type Workout = { day: number; exercises: Exercise[] };
type HistoryEntry = { id: string; date: string; day: number; completed: boolean };

const weekdays = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const seeded: Workout[] = [
  { day: 0, exercises: [
    { id: "1", name: "Supino reto", sets: "4 séries", reps: "8–10 reps", completed: false, description: "Deite-se com os pés firmes no chão. Segure a barra um pouco além da largura dos ombros, desça de forma controlada até o meio do peito e empurre sem travar os cotovelos." },
    { id: "2", name: "Supino inclinado", sets: "3 séries", reps: "10–12 reps", completed: false, description: "Ajuste o banco entre 30° e 45°. Com as escápulas apoiadas, desça os halteres na linha superior do peito e suba mantendo os punhos alinhados." },
    { id: "3", name: "Crucifixo com halteres", sets: "3 séries", reps: "12 reps", completed: false, description: "Mantenha uma leve flexão nos cotovelos. Abra os braços em arco até sentir o alongamento no peitoral e retorne sem juntar os halteres com impacto." }
  ] },
  { day: 2, exercises: [{ id: "4", name: "Puxada frontal", sets: "4 séries", reps: "10 reps", completed: false }] },
  { day: 4, exercises: [{ id: "5", name: "Agachamento livre", sets: "4 séries", reps: "8 reps", completed: false }] }
];

const todayIndex = (() => { const day = new Date().getDay(); return day === 0 ? 6 : day - 1; })();
const key = "move-workouts-v1";
const historyKey = "move-workout-history-v1";
const mediaDatabase = "move-media-v1";
const mediaStore = "files";

function dateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getMediaItems(exercise: Exercise): MediaItem[] {
  if (exercise.media?.length) return exercise.media.filter((item) => Boolean(item.url));
  return exercise.mediaUrl ? [{ id: "legacy-media", url: exercise.mediaUrl, type: exercise.mediaType ?? "image" }] : [];
}

function openMediaDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(mediaDatabase, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(mediaStore)) request.result.createObjectStore(mediaStore); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveMedia(id: string, file: Blob) {
  const database = await openMediaDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(mediaStore, "readwrite");
    transaction.objectStore(mediaStore).put(file, id);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

async function loadMedia(id: string) {
  const database = await openMediaDatabase();
  const file = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = database.transaction(mediaStore, "readonly").objectStore(mediaStore).get(id);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return file;
}

function storageVersion(workouts: Workout[]) {
  return workouts.map((workout) => ({ ...workout, exercises: workout.exercises.map(({ mediaUrl, mediaType, media, ...exercise }) => ({ ...exercise, media: media?.map(({ id, type }) => ({ id, type })) })) }));
}

async function restoreMedia(workouts: Workout[]) {
  return Promise.all(workouts.map(async (workout) => ({ ...workout, exercises: await Promise.all(workout.exercises.map(async (exercise) => {
    const sourceMedia = exercise.media ?? (exercise.mediaUrl ? [{ id: `legacy-${exercise.id}`, url: exercise.mediaUrl, type: exercise.mediaType ?? "image" }] : []);
    const media = await Promise.all(sourceMedia.map(async (item) => {
      let file = await loadMedia(item.id);
      if (!file && item.url?.startsWith("data:")) { const legacyFile = await fetch(item.url).then((response) => response.blob()); await saveMedia(item.id, legacyFile); file = legacyFile; }
      return file ? { ...item, url: URL.createObjectURL(file) } : item;
    }));
    return { ...exercise, media, mediaUrl: undefined, mediaType: undefined };
  })) })));
}

function icon(kind: "media" | "trash") { return kind === "media" ? "⌑" : "×"; }

export default function WorkoutDashboard() {
  const [workouts, setWorkouts] = useState<Workout[]>(seeded);
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [open, setOpen] = useState(false);
  const [exerciseDetail, setExerciseDetail] = useState<Exercise | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(key);
    const savedHistory = localStorage.getItem(historyKey);
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    const storedWorkouts = saved ? JSON.parse(saved) as Workout[] : seeded;
    void restoreMedia(storedWorkouts).then((restored) => { setWorkouts(restored); setHydrated(true); }).catch(() => setHydrated(true));
  }, []);
  useEffect(() => { if (hydrated) localStorage.setItem(key, JSON.stringify(storageVersion(workouts))); }, [workouts, hydrated]);
  useEffect(() => { if (hydrated) localStorage.setItem(historyKey, JSON.stringify(history)); }, [history, hydrated]);

  const exercises = useMemo(() => workouts.find((workout) => workout.day === selectedDay)?.exercises ?? [], [workouts, selectedDay]);
  const done = exercises.filter((exercise) => exercise.completed).length;
  const percentage = exercises.length ? Math.round((done / exercises.length) * 100) : 0;
  const date = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date());

  function updateExercises(mutator: (items: Exercise[]) => Exercise[]) {
    setWorkouts((current) => {
      const existing = current.find((workout) => workout.day === selectedDay);
      if (!existing) return [...current, { day: selectedDay, exercises: mutator([]) }];
      return current.map((workout) => workout.day === selectedDay ? { ...workout, exercises: mutator(workout.exercises) } : workout);
    });
  }
  function toggle(id: string) {
    const nextExercises = exercises.map((item) => item.id === id ? { ...item, completed: !item.completed } : item);
    const completed = nextExercises.length > 0 && nextExercises.every((item) => item.completed);
    updateExercises(() => nextExercises);
    setHistory((current) => {
      const date = dateKey();
      const entry = { id: `${date}-${selectedDay}`, date, day: selectedDay, completed };
      const exists = current.some((item) => item.date === date && item.day === selectedDay);
      return exists ? current.map((item) => item.date === date && item.day === selectedDay ? entry : item) : [entry, ...current];
    });
  }
  function remove(id: string) { updateExercises((items) => items.filter((item) => item.id !== id)); }
  async function attachMedia(id: string, event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []); if (!files.length) return;
    try {
      const additions = await Promise.all(files.map(async (file) => {
        const mediaId = crypto.randomUUID();
        await saveMedia(mediaId, file);
        return { id: mediaId, url: URL.createObjectURL(file), type: file.type.startsWith("video/") ? "video" : "image" } as MediaItem;
      }));
      updateExercises((items) => items.map((item) => item.id === id ? { ...item, media: [...getMediaItems(item), ...additions], mediaUrl: undefined, mediaType: undefined } : item));
    } catch {
      window.alert("Não foi possível salvar essa mídia no dispositivo. Verifique o espaço disponível e tente novamente.");
    } finally {
      event.target.value = "";
    }
  }
  function addExercise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim(); if (!name) return;
    updateExercises((items) => [...items, { id: crypto.randomUUID(), name, sets: `${form.get("sets")} séries`, reps: `${form.get("reps")} reps`, description: String(form.get("description") || "").trim(), completed: false }]);
    setOpen(false);
  }

  return <main className="shell">
    <header className="topbar"><div className="brand"><i className="brand-mark" />move</div><div className="period">{date}</div></header>
    <section className="hero"><div><p className="eyebrow">Plano de treino</p><h1>Seu ritmo, seu progresso.</h1></div><p>Organize cada treino da semana e mantenha o foco no que importa: evoluir um pouco a cada dia.</p></section>
    <nav className="week" aria-label="Dias da semana">{weekdays.map((name, index) => <button key={name} className={`day ${selectedDay === index ? "active" : ""} ${workouts.some((w) => w.day === index) ? "has-workout" : ""}`} onClick={() => setSelectedDay(index)}><span className="day-name">{name}</span><span className="day-num">{String(index + 14).padStart(2, "0")}</span><i className="dot" /></button>)}</nav>
    <div className="content"><section className="card"><div className="workout-head"><div><h2>{weekdays[selectedDay].slice(0,1) + weekdays[selectedDay].slice(1).toLowerCase()} · Treino</h2><small>{exercises.length ? `${exercises.length} exercícios planejados` : "Monte o treino deste dia"}</small></div><button className="add" onClick={() => setOpen(true)}>+ Exercício</button></div>
      {exercises.length === 0 ? <div className="empty"><strong>Dia livre por enquanto</strong>Adicione o primeiro exercício para começar.</div> : exercises.map((exercise) => <ExerciseRow key={exercise.id} exercise={exercise} onToggle={toggle} onRemove={remove} onMedia={attachMedia} onOpen={setExerciseDetail} />)}
    </section><aside className="aside"><section className="card progress"><h3>Progresso de hoje</h3><div className="ring-row"><div className="ring" style={{ "--progress": `${percentage}%` } as React.CSSProperties}><div className="ring-in">{percentage}%</div></div><div className="progress-copy"><strong>{done} de {exercises.length}</strong><span>exercícios concluídos</span></div></div></section><HistoryCard history={history} /><section className="card tip"><span className="tip-label">LEMBRETE</span><h3>Consistência vence.</h3><p>Registre seu treino e celebre cada pequena evolução.</p></section></aside></div>
    <TrainingPath history={history} />
    {open && <AddExerciseModal onClose={() => setOpen(false)} onSubmit={addExercise} />}
    {exerciseDetail && <ExerciseDetailModal exercise={exerciseDetail} onClose={() => setExerciseDetail(null)} />}
  </main>;
}

function ExerciseRow({ exercise, onToggle, onRemove, onMedia, onOpen }: { exercise: Exercise; onToggle: (id: string) => void; onRemove: (id: string) => void; onMedia: (id: string, event: ChangeEvent<HTMLInputElement>) => void; onOpen: (exercise: Exercise) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const media = getMediaItems(exercise);
  const preview = media[0];
  return <article className="exercise" onClick={() => onOpen(exercise)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") onOpen(exercise); }}><input className="check" type="checkbox" checked={exercise.completed} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()} onChange={() => onToggle(exercise.id)} aria-label={`Concluir ${exercise.name}`} /><div className="media">{preview ? preview.type === "video" ? <><video src={preview.url} muted /><span className="play">▶</span></> : <img src={preview.url} alt={`Demonstração de ${exercise.name}`} /> : <span>⌁</span>}{media.length > 1 && <span className="media-count">+{media.length - 1}</span>}</div><div><div className="exercise-title">{exercise.name}</div><div className="exercise-meta">{exercise.sets} · {exercise.reps} · {media.length ? `${media.length} mídias` : "ver instruções"}</div></div><div className="exercise-actions" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}><input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(event) => onMedia(exercise.id, event)} /><button className="icon-btn media-add" onClick={() => input.current?.click()} title="Adicionar imagens ou vídeos" aria-label="Adicionar imagens ou vídeos">+ mídia</button><button className="icon-btn" onClick={() => onRemove(exercise.id)} title="Excluir exercício" aria-label="Excluir exercício">{icon("trash")}</button></div></article>;
}

function HistoryCard({ history }: { history: HistoryEntry[] }) {
  const entries = [...history].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  return <section className="card history"><div className="history-head"><h3>Histórico</h3><span>últimos registros</span></div>{entries.length ? <ul>{entries.map((entry) => <li key={entry.id}><div><strong>{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${entry.date}T12:00:00`))}</strong><small>{weekdays[entry.day].slice(0, 1) + weekdays[entry.day].slice(1).toLowerCase()}</small></div><b className={entry.completed ? "complete" : "incomplete"}>{entry.completed ? "Concluído" : "Não concluído"}</b></li>)}</ul> : <p className="history-empty">Ao marcar um exercício, o status do treino de hoje aparecerá aqui.</p>}</section>;
}

function TrainingPath({ history }: { history: HistoryEntry[] }) {
  const entriesByDate = new Map<string, HistoryEntry>();
  history.forEach((entry) => {
    const current = entriesByDate.get(entry.date);
    if (!current || entry.completed) entriesByDate.set(entry.date, entry);
  });
  const trainingDays = [...entriesByDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const completedTotal = new Set(history.filter((entry) => entry.completed).map((entry) => entry.date)).size;
  return <section className="card training-path"><div className="path-header"><div><p className="eyebrow">CONSISTÊNCIA</p><h2>Seu caminho de treino</h2></div><div className="trained-total"><strong>{completedTotal}</strong><span>{completedTotal === 1 ? "dia treinado" : "dias treinados"}</span></div></div>{trainingDays.length ? <><ol className="path-days" style={{ "--path-count": trainingDays.length } as React.CSSProperties}>{trainingDays.map((entry, index) => {
    const date = entry.date;
    const state = entry?.completed ? "done" : entry ? "missed" : "empty";
    const isToday = date === dateKey();
    return <li key={date} className={`${state} ${isToday ? "today" : ""}`}><span className="path-line" /><i>{state === "done" ? "✓" : "·"}</i><b>Dia {index + 1}</b><small>{new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(new Date(`${date}T12:00:00`))}</small></li>;
  })}</ol><div className="path-key"><span><i className="key-done">✓</i>{completedTotal} concluídos</span><span><i className="key-missed">·</i>Não concluído</span></div></> : <p className="path-empty">A trilha começa quando você registra o primeiro treino.</p>}</section>;
}

function AddExerciseModal({ onClose, onSubmit }: { onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}><form className="modal" onSubmit={onSubmit} onMouseDown={(event) => event.stopPropagation()}><div className="modal-top"><h2>Novo exercício</h2><button type="button" className="close" onClick={onClose}>×</button></div><div className="form-grid"><div className="field full"><label htmlFor="name">Nome do exercício</label><input id="name" name="name" placeholder="Ex.: Desenvolvimento com halteres" autoFocus required /></div><div className="field"><label htmlFor="sets">Séries</label><select id="sets" name="sets" defaultValue="3"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></div><div className="field"><label htmlFor="reps">Repetições</label><input id="reps" name="reps" defaultValue="10–12" required /></div><div className="field full"><label htmlFor="description">Como executar</label><textarea id="description" name="description" placeholder="Explique a postura e os principais movimentos." rows={3} /></div></div><p className="hint">Depois de criar, use o ícone de mídia ao lado do exercício para anexar uma imagem ou um vídeo.</p><button className="submit">Adicionar ao treino</button></form></div>;
}

function ExerciseDetailModal({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const media = getMediaItems(exercise);
  const [selectedMedia, setSelectedMedia] = useState(0);
  const current = media[selectedMedia];
  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}><section className="modal exercise-detail" role="dialog" aria-modal="true" aria-label={`Detalhes de ${exercise.name}`} onMouseDown={(event) => event.stopPropagation()}><div className="modal-top"><div><p className="eyebrow">{exercise.sets} · {exercise.reps}</p><h2>{exercise.name}</h2></div><button type="button" className="close" onClick={onClose} aria-label="Fechar">×</button></div><div className="detail-media">{current ? current.type === "video" ? <video src={current.url} controls autoPlay /> : <img src={current.url} alt={`Demonstração de ${exercise.name}`} /> : <div className="detail-media-placeholder">Nenhuma mídia adicionada<br /><span>Use o ícone ⌑ na lista para anexar imagens ou vídeos.</span></div>}</div>{media.length > 1 && <div className="media-gallery" aria-label="Galeria de mídias">{media.map((item, index) => <button type="button" key={item.id} className={`media-thumb ${selectedMedia === index ? "selected" : ""}`} onClick={() => setSelectedMedia(index)} aria-label={`Abrir mídia ${index + 1}`}>{item.type === "video" ? <><video src={item.url} muted /><span>▶</span></> : <img src={item.url} alt="" />}</button>)}</div>}<div className="execution"><span>COMO EXECUTAR</span><p>{exercise.description || "Adicione uma descrição ao criar o exercício para registrar a forma correta de execução."}</p></div></section></div>;
}
