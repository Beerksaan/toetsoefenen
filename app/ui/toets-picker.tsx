"use client";

import { useEffect, useRef, useState } from "react";

type StorySize = "big" | "small";

type Story = {
  id: string;
  title: string;
  role: string;
  goal: string;
  reason: string;
  criteria: string[];
  noSchema?: boolean;
};

const STORIES_A: Record<StorySize, Story[]> = {
  big: [
    { id: "A", title: "Lessen toevoegen aan een cursus", role: "docent", goal: "lessen kunnen toevoegen aan mijn cursus", reason: "mijn studenten het lesmateriaal kunnen bekijken", criteria: ["Nieuw model `Lesson` met id, title, content, order (Int), courseId, createdAt", "1:N relatie: een Course heeft veel Lessons", "Op de cursusdetailpagina een lijst van lessen, gesorteerd op order", "Alleen de docent van die cursus (of admin) ziet een formulier om een les toe te voegen", "Server action createLesson valideert eigenaarschap en roept revalidatePath aan", "Seed minstens 2 lessen per bestaande cursus"] },
    { id: "B", title: "Cursus-tags (impliciete M:N)", role: "docent", goal: "tags kunnen toevoegen aan mijn cursus", reason: "studenten cursussen makkelijker kunnen vinden", criteria: ["Nieuw model Tag met id en name (unique)", "Impliciete M:N relatie tussen Course en Tag", "Op de cursusdetailpagina worden de tags van de cursus getoond", "Op de cursusoverzichtspagina kan gefilterd worden op één tag (?tag=frontend, server component leest searchParams)", "Alleen de docent van de cursus (of admin) mag tags toevoegen of verwijderen", "Seed minstens 3 tags, gekoppeld aan bestaande cursussen"] },
    { id: "C", title: "Opdrachten met cijfers (expliciete M:N)", role: "docent", goal: "opdrachten kunnen aanmaken in mijn cursus en per student een cijfer geven", reason: "ik per opdracht kan beoordelen in plaats van alleen een eindcijfer per cursus", criteria: ["Nieuw model Assignment: id, title, courseId, createdAt — 1:N met Course", "Nieuw model Submission (expliciete koppeltabel): id, assignmentId, studentId, grade (Float?), submittedAt (default now()), @@unique([assignmentId, studentId])", "Op de cursusdetailpagina ziet de docent per opdracht een lijst van ingeschreven studenten met een input voor het cijfer", "Server action setSubmissionGrade controleert dat de aanroeper docent is van de cursus", "Studenten zien op hun profielpagina hun cijfers per opdracht", "Seed minstens 1 opdracht per cursus + een paar submissions"] },
    { id: "D", title: "Reacties op mededelingen", role: "ingeschreven student", goal: "kunnen reageren op een mededeling van mijn docent", reason: "ik vragen kan stellen of kan laten weten dat ik iets gelezen heb", criteria: ["Nieuw model Comment met id, body, announcementId, userId, createdAt", "1:N: Announcement → Comment[] en User → Comment[]", "Op de cursusdetailpagina worden per mededeling de reacties getoond (naam + tijd + tekst)", "Client component met reactieformulier — alleen zichtbaar voor ingeschreven studenten of de docent van de cursus", "Server action addComment met RBAC-check (student moet ingeschreven zijn, óf docent moet eigenaar zijn)", "revalidatePath na opslaan", "Seed 1–2 reacties per mededeling"] },
    { id: "E", title: "Favoriete cursussen (impliciete M:N)", role: "student", goal: "cursussen als favoriet kunnen markeren", reason: "ik ze snel kan terugvinden op mijn profiel", criteria: ["Impliciete M:N relatie tussen User en Course (relatienaam bijv. favoritedBy / favorites)", "Knop 'Favoriet' op de cursusdetailpagina (client component, toggle aan/uit)", "Server action toggleFavorite(courseId) — leest sessie, voegt toe of verwijdert", "Op de profielpagina een sectie 'Mijn favorieten' met de gemarkeerde cursussen", "revalidatePath op zowel cursus- als profielpagina", "Seed minstens 2 favorieten voor de bestaande studenten"] },
  ],
  small: [
    { id: "F", title: "Wachtwoord wijzigen", role: "ingelogde gebruiker", goal: "mijn wachtwoord kunnen wijzigen vanaf mijn profielpagina", reason: "ik mijn account veilig kan houden", noSchema: true, criteria: ["Nieuwe sectie op de profielpagina met een formulier (huidig wachtwoord, nieuw wachtwoord)", "Client component voor het formulier", "Server action changePassword vergelijkt huidig wachtwoord met bcrypt.compare", "Hasht nieuw wachtwoord met bcrypt.hash (10 rounds) en update de User", "Geeft foutmelding bij onjuist huidig wachtwoord", "De sessie bepaalt welke user — géén userId uit het formulier vertrouwen", "Na een geslaagde wijziging werkt inloggen met het nieuwe wachtwoord"] },
    { id: "G", title: "Cursus-categorieën via enum", role: "docent", goal: "bij het aanmaken van een cursus een categorie kiezen (bijv. PROGRAMMEREN, DESIGN, DATA)", reason: "cursussen beter geordend zijn", criteria: ["Nieuwe enum Category in het schema met minstens 3 waarden", "Course krijgt een verplicht veld category (met @default)", "Het formulier voor een nieuwe cursus krijgt een <select> voor de categorie", "Op de cursusoverzichtspagina staan de cursussen gegroepeerd per categorie", "Nieuw script in package.json: 'db:studio': 'prisma studio'", "Seed bijgewerkt zodat elke cursus een categorie heeft"] },
    { id: "H", title: "Inschrijflimiet per cursus", role: "docent", goal: "een maximum aantal studenten kunnen instellen voor mijn cursus", reason: "mijn cursus niet overbezet raakt", criteria: ["Course krijgt een nieuw veld maxStudents (Int, nullable — null = onbeperkt)", "Op het formulier voor een nieuwe cursus een input voor het maximum", "Server action enroll geeft een foutmelding als de cursus vol zit (telt huidige enrollments)", "Op de cursusdetailpagina staat 'X / Y plekken bezet'", "Als de cursus vol is wordt de inschrijfknop uitgeschakeld (client component)", "Seed bijgewerkt: minstens één cursus met een limiet"] },
    { id: "I", title: "Cursus bewerken", role: "docent", goal: "de naam en beschrijving van mijn eigen cursus kunnen bewerken", reason: "ik typfouten of verouderde informatie kan corrigeren", noSchema: true, criteria: ["Nieuwe route app/courses/[id]/edit/page.tsx — alleen voor de docent van de cursus of admin (anders redirect)", "Server component pagina die de huidige waarden als defaults meegeeft aan een formulier (client component)", "Server action updateCourse(courseId, formData): RBAC op eigenaar-docent of admin, valideert niet-lege naam", "revalidatePath op /courses en /courses/[id]", "Vanuit de cursusdetailpagina een 'Bewerk'-knop die alleen zichtbaar is voor eigenaar of admin"] },
    { id: "J", title: "Mededeling verwijderen", role: "docent", goal: "een mededeling die ik zelf heb geplaatst kunnen verwijderen", reason: "ik fouten of verouderde informatie kan opruimen", noSchema: true, criteria: ["Verwijder-knop naast elke mededeling op de cursusdetailpagina", "Alleen zichtbaar voor de docent van de cursus of admin", "Server action deleteAnnouncement(announcementId) haalt de mededeling op en controleert dat de aanroeper docent is van de cursus (of admin)", "Verwijdert via prisma.announcement.delete", "revalidatePath op de cursuspagina", "Foutmelding als iemand anders dan de docent/admin het probeert"] },
  ],
};

const STORIES_B: Record<StorySize, Story[]> = {
  big: [
    { id: "A", title: "Lesmateriaal per cursus", role: "docent", goal: "bronnen (links) kunnen toevoegen aan mijn cursus", reason: "studenten makkelijk bij het lesmateriaal kunnen", criteria: ["Nieuw model Resource met id, title, url (String), courseId, createdAt", "1:N relatie: Course → Resource[]", "Op de cursusdetailpagina een lijst van bronnen", "Alleen de docent van die cursus (of admin) ziet een formulier om een bron toe te voegen", "Server action addResource valideert eigenaarschap en roept revalidatePath aan", "Seed minstens 2 bronnen per bestaande cursus"] },
    { id: "B", title: "Vaardigheden (impliciete M:N)", role: "docent", goal: "vaardigheden kunnen koppelen aan mijn cursus (bijv. JavaScript, SQL, CSS)", reason: "studenten kunnen zien welke skills ze leren", criteria: ["Nieuw model Skill met id en name (unique)", "Impliciete M:N relatie tussen Course en Skill", "Op de cursusdetailpagina worden de vaardigheden getoond", "Op de cursusoverzichtspagina kan gefilterd worden op één vaardigheid (?skill=javascript, server component leest searchParams)", "Alleen de docent van de cursus (of admin) mag vaardigheden toevoegen of verwijderen", "Seed minstens 3 vaardigheden, gekoppeld aan bestaande cursussen"] },
    { id: "C", title: "Groepsprojecten met leden (expliciete M:N)", role: "docent", goal: "groepsprojecten kunnen aanmaken in mijn cursus en studenten eraan koppelen met een rol", reason: "ik groepswerk kan organiseren", criteria: ["Nieuw model Project: id, title, courseId, createdAt — 1:N met Course", "Nieuw model ProjectMember (expliciete koppeltabel): id, projectId, studentId, role (String, bijv. 'leider' of 'lid'), joinedAt (default now()), @@unique([projectId, studentId])", "Op de cursusdetailpagina ziet de docent per project de leden met hun rol", "Server action addProjectMember controleert dat de aanroeper docent is van de cursus", "Studenten zien op hun profielpagina hun projecten en rol", "Seed minstens 1 project per cursus met een paar leden"] },
    { id: "D", title: "Beoordelingen per cursus", role: "ingeschreven student", goal: "een beoordeling (sterren + opmerking) achterlaten bij een cursus", reason: "andere studenten weten wat ze kunnen verwachten", criteria: ["Nieuw model Review met id, rating (Int), comment (String), courseId, studentId, createdAt", "1:N: Course → Review[] en User → Review[]", "Op de cursusdetailpagina worden beoordelingen getoond (sterren + naam + tekst)", "Client component met beoordelingsformulier — alleen zichtbaar voor ingeschreven studenten", "Server action addReview met RBAC-check (student moet ingeschreven zijn), maximaal 1 review per student per cursus", "revalidatePath na opslaan", "Seed 1–2 beoordelingen per cursus"] },
    { id: "E", title: "Cursus-aanbevelingen (impliciete M:N)", role: "student", goal: "cursussen kunnen aanraden aan medestudenten", reason: "populaire cursussen beter zichtbaar worden", criteria: ["Impliciete M:N relatie tussen User en Course (relatienaam bijv. recommendedBy / recommendations)", "Knop 'Aanraden' op de cursusdetailpagina (client component, toggle aan/uit)", "Server action toggleRecommendation(courseId) — leest sessie, voegt toe of verwijdert", "Op de profielpagina een sectie 'Mijn aanbevelingen' met de aanbevolen cursussen", "revalidatePath op zowel cursus- als profielpagina", "Seed minstens 2 aanbevelingen voor bestaande studenten"] },
  ],
  small: [
    { id: "F", title: "Account verwijderen", role: "ingelogde gebruiker", goal: "mijn account kunnen verwijderen", reason: "mijn gegevens niet bewaard blijven als ik stop", noSchema: true, criteria: ["Nieuwe sectie op de profielpagina met een formulier (wachtwoord ter bevestiging)", "Client component voor het formulier", "Server action deleteAccount vergelijkt wachtwoord met bcrypt.compare", "Verwijdert User, wist sessie-cookie, redirect naar /login", "Geeft foutmelding bij onjuist wachtwoord", "De sessie bepaalt welke user — geen userId uit het formulier vertrouwen"] },
    { id: "G", title: "Cursusniveau via enum", role: "docent", goal: "bij het aanmaken van een cursus een niveau kiezen (BEGINNER, GEVORDERD, EXPERT)", reason: "studenten weten hoe moeilijk de cursus is", criteria: ["Nieuwe enum Level in het schema met 3 waarden", "Course krijgt een verplicht veld level (met @default)", "Het formulier voor een nieuwe cursus krijgt een <select> voor het niveau", "Op de cursusoverzichtspagina staan de cursussen gegroepeerd per niveau", "Nieuw script in package.json: 'db:studio': 'prisma studio'", "Seed bijgewerkt zodat elke cursus een niveau heeft"] },
    { id: "H", title: "Startdatum per cursus", role: "docent", goal: "een startdatum kunnen instellen voor mijn cursus", reason: "studenten zich pas kunnen inschrijven als de cursus begonnen is", criteria: ["Course krijgt een nieuw veld startsAt (DateTime, nullable — null = direct beschikbaar)", "Op het formulier voor een nieuwe cursus een date-input voor de startdatum", "Server action enroll geeft een foutmelding als startsAt in de toekomst ligt", "Op de cursusdetailpagina staat 'Start op: [datum]' of 'Direct beschikbaar'", "Als de cursus nog niet gestart is, wordt de inschrijfknop uitgeschakeld (client component)", "Seed bijgewerkt: minstens één cursus met een toekomstige startdatum"] },
    { id: "I", title: "Mededeling bewerken", role: "docent", goal: "een mededeling die ik zelf heb geplaatst kunnen bewerken", reason: "ik fouten kan corrigeren", noSchema: true, criteria: ["Bewerkknop naast elke mededeling op de cursusdetailpagina — alleen voor docent van de cursus of admin", "Klikt open naar een formulier (client component) met de huidige titel en body als defaults", "Server action updateAnnouncement(announcementId, formData): RBAC op eigenaar-docent of admin, valideert niet-lege titel", "revalidatePath op de cursuspagina", "Foutmelding als iemand anders dan de docent/admin het probeert"] },
    { id: "J", title: "Student uitschrijven (door docent)", role: "docent", goal: "een student uit mijn cursus kunnen verwijderen", reason: "ik mijn deelnemerslijst actueel kan houden", noSchema: true, criteria: ["Op de cursusdetailpagina ziet de docent per ingeschreven student een 'Uitschrijven'-knop", "Alleen zichtbaar voor de docent van de cursus of admin", "Server action removeStudent(enrollmentId) haalt enrollment op en controleert dat aanroeper docent is van de bijbehorende cursus (of admin)", "Verwijdert via prisma.enrollment.delete", "revalidatePath op de cursuspagina", "Foutmelding als iemand anders dan de docent/admin het probeert"] },
  ],
};

function getVersion(): "A" | "B" {
  if (typeof window === "undefined") return "B";
  const params = new URLSearchParams(window.location.search);
  const v = params.get("v")?.toUpperCase();
  if (v === "A") return "A";
  return "B";
}

function getStories(version: "A" | "B") {
  return version === "B" ? STORIES_B : STORIES_A;
}

type Choice = { big: string | null; small: string | null };

export default function ToetsPicker() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hydrated, setHydrated] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [choice, setChoice] = useState<Choice>({ big: null, small: null });
  const [draft, setDraft] = useState<Choice>({ big: null, small: null });
  const [expanded, setExpanded] = useState<string | null>(null);
  const [mode, setMode] = useState<"view" | "edit">("edit");
  const [version, setVersion] = useState<"A" | "B">("A");

  const stories = getStories(version);
  const storageKey = `toets-picker-v1-${version}`;

  function findStory(size: StorySize, id: string | null): Story | null {
    if (!id) return null;
    return stories[size].find((s) => s.id === id) ?? null;
  }

  useEffect(() => {
    const v = getVersion();
    setVersion(v);
    const key = `toets-picker-v1-${v}`;

    let saved: Choice | null = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) saved = JSON.parse(raw) as Choice;
    } catch {
      // ignore corrupt storage
    }

    if (saved && saved.big && saved.small) {
      setChoice(saved);
      setDraft(saved);
      setMode("view");
    } else {
      setMode("edit");
      setAutoOpen(true);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!autoOpen) return;
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
    setAutoOpen(false);
  }, [autoOpen]);

  function openDialog() {
    setDraft(choice);
    setExpanded(null);
    setMode(choice.big && choice.small ? "view" : "edit");
    const d = dialogRef.current;
    if (d && !d.open) d.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function startEdit() {
    setDraft(choice);
    setExpanded(null);
    setMode("edit");
  }

  function confirm() {
    if (!draft.big || !draft.small) return;
    localStorage.setItem(storageKey, JSON.stringify(draft));
    setChoice(draft);
    setExpanded(null);
    setMode("view");
  }

  function clearChoice() {
    localStorage.removeItem(storageKey);
    setChoice({ big: null, small: null });
    setDraft({ big: null, small: null });
    setMode("edit");
  }

  if (!hydrated) return null;

  const hasChoice = choice.big && choice.small;
  const canConfirm = draft.big && draft.small;
  const bigStory = findStory("big", choice.big);
  const smallStory = findStory("small", choice.small);

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="toets-picker-pill fixed bottom-4 right-4 z-40 rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-sm shadow-lg hover:shadow-xl hover:border-zinc-300 hover:-translate-y-0.5 transition duration-200 flex items-center gap-2"
        aria-label="Toets user stories kiezen"
      >
        {hasChoice ? (
          <>
            <span className="inline-flex items-center justify-center size-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
              ✓
            </span>
            <span className="font-medium">
              {choice.big} · {choice.small}
            </span>
            <span className="text-zinc-400 text-xs">wijzig</span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center justify-center size-6 rounded-full bg-amber-100 text-amber-700 text-xs font-semibold">
              !
            </span>
            <span className="font-medium">Kies je stories</span>
          </>
        )}
      </button>

      <dialog
        ref={dialogRef}
        className="toets-picker-dialog m-auto rounded-2xl shadow-2xl p-0 w-[min(960px,94vw)] max-h-[90vh] open:flex open:flex-col border border-zinc-200 bg-white"
        onClose={() => setExpanded(null)}
      >
        <header className="px-6 pt-6 pb-4 border-b border-zinc-200 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-xl font-semibold">
              {mode === "view" ? "Jouw user stories" : "Kies je user stories"}
            </h2>
            <p className="text-sm text-zinc-600 mt-1">
              {mode === "view"
                ? "Dit zijn de stories die je hebt gekozen. Focus!"
                : "Kies één grote en één kleine story. Je hebt 2 uur."}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            className="text-zinc-400 hover:text-zinc-700 text-2xl leading-none"
            aria-label="Sluiten"
          >
            ×
          </button>
        </header>

        {mode === "view" && bigStory && smallStory ? (
          <div className="overflow-y-auto px-6 py-5 flex-1 space-y-5">
            <ChosenStoryCard size="big" story={bigStory} />
            <ChosenStoryCard size="small" story={smallStory} />
          </div>
        ) : (
          <div className="overflow-y-auto px-6 py-5 flex-1">
            <StoryGroup
              size="big"
              label="Grote user stories"
              sublabel="±70–80 min · nieuw model + meerdere schermen"
              stories={stories.big}
              selected={draft.big}
              expanded={expanded}
              onSelect={(id) => setDraft((d) => ({ ...d, big: id }))}
              onToggle={(id) =>
                setExpanded((e) => (e === `big-${id}` ? null : `big-${id}`))
              }
              prefix="big"
            />
            <div className="h-6" />
            <StoryGroup
              size="small"
              label="Kleine user stories"
              sublabel="±30–45 min · klein schema-tweak of puur server action"
              stories={stories.small}
              selected={draft.small}
              expanded={expanded}
              onSelect={(id) => setDraft((d) => ({ ...d, small: id }))}
              onToggle={(id) =>
                setExpanded((e) => (e === `small-${id}` ? null : `small-${id}`))
              }
              prefix="small"
            />
          </div>
        )}

        <footer className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 rounded-b-2xl flex items-center justify-between gap-4 shrink-0">
          {mode === "view" ? (
            <>
              <div className="text-sm text-zinc-600">
                Veel succes — blijf gefocust.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearChoice}
                  className="text-sm text-zinc-500 hover:text-zinc-800 px-3 py-2"
                >
                  Wissen
                </button>
                <button
                  type="button"
                  onClick={startEdit}
                  className="text-sm px-4 py-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 flex items-center gap-1.5"
                >
                  <span aria-hidden>✎</span>
                  Andere kiezen
                </button>
                <button
                  type="button"
                  onClick={closeDialog}
                  className="text-sm px-4 py-2 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
                >
                  Aan de slag
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-sm text-zinc-700">
                {draft.big || draft.small ? (
                  <span>
                    Selectie:{" "}
                    <strong>{draft.big ?? "—"} grote</strong>
                    {" + "}
                    <strong>{draft.small ?? "—"} kleine</strong>
                  </span>
                ) : (
                  <span className="text-zinc-500">Nog niets gekozen</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {hasChoice && (
                  <button
                    type="button"
                    onClick={() => setMode("view")}
                    className="text-sm text-zinc-500 hover:text-zinc-800 px-3 py-2"
                  >
                    Annuleren
                  </button>
                )}
                {!hasChoice && (
                  <button
                    type="button"
                    onClick={closeDialog}
                    className="text-sm px-4 py-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50"
                  >
                    Sluiten
                  </button>
                )}
                <button
                  type="button"
                  onClick={confirm}
                  disabled={!canConfirm}
                  className="text-sm px-4 py-2 rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed"
                >
                  {hasChoice ? "Opslaan" : "Bevestig keuze"}
                </button>
              </div>
            </>
          )}
        </footer>
      </dialog>

      {hasChoice && (bigStory || smallStory) && (
        <div className="sr-only" aria-live="polite">
          Gekozen: {choice.big} en {choice.small}
        </div>
      )}
    </>
  );
}

function ChosenStoryCard({
  size,
  story,
}: {
  size: StorySize;
  story: Story;
}) {
  const label = size === "big" ? "Grote story" : "Kleine story";
  const accent =
    size === "big"
      ? "bg-indigo-50 text-indigo-700 border-indigo-100"
      : "bg-emerald-50 text-emerald-700 border-emerald-100";
  return (
    <article className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
      <header className={`px-5 py-3 border-b ${accent} flex items-center gap-3`}>
        <span className="font-mono text-sm font-semibold">{story.id}</span>
        <span className="text-xs uppercase tracking-wide font-semibold opacity-80">
          {label}
        </span>
        {story.noSchema && (
          <span className="ml-auto text-[10px] uppercase tracking-wide bg-white/70 text-zinc-600 px-1.5 py-0.5 rounded">
            geen schema
          </span>
        )}
      </header>
      <div className="p-5">
        <h3 className="text-lg font-semibold">{story.title}</h3>
        <p className="text-sm text-zinc-600 mt-2 leading-snug">
          Als <em>{story.role}</em> wil ik <em>{story.goal}</em>, zodat{" "}
          <em>{story.reason}</em>.
        </p>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mt-5 mb-2">
          Acceptatiecriteria
        </h4>
        <ul className="space-y-1.5 text-sm text-zinc-700 list-disc pl-5">
          {story.criteria.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function StoryGroup({
  label,
  sublabel,
  stories,
  selected,
  expanded,
  onSelect,
  onToggle,
  prefix,
}: {
  size: StorySize;
  label: string;
  sublabel: string;
  stories: Story[];
  selected: string | null;
  expanded: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  prefix: string;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
          {label}
        </h3>
        <span className="text-xs text-zinc-400">{sublabel}</span>
      </div>
      <ul className="space-y-2">
        {stories.map((story) => {
          const isSelected = selected === story.id;
          const isExpanded = expanded === `${prefix}-${story.id}`;
          return (
            <li key={story.id}>
              <label
                className={`block rounded-xl border transition cursor-pointer ${
                  isSelected
                    ? "border-zinc-900 bg-zinc-900/[0.03] ring-1 ring-zinc-900"
                    : "border-zinc-200 bg-white hover:border-zinc-300"
                }`}
              >
                <div className="flex items-start gap-3 p-4">
                  <input
                    type="radio"
                    name={`story-${prefix}`}
                    value={story.id}
                    checked={isSelected}
                    onChange={() => onSelect(story.id)}
                    className="mt-1 size-4 accent-zinc-900"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-mono text-xs font-semibold text-zinc-500">
                        {story.id}
                      </span>
                      <span className="font-medium">{story.title}</span>
                      {story.noSchema && (
                        <span className="text-[10px] uppercase tracking-wide text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          geen schema
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-600 mt-1 leading-snug">
                      Als <em>{story.role}</em> wil ik <em>{story.goal}</em>,
                      zodat <em>{story.reason}</em>.
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onToggle(story.id);
                      }}
                      className="text-xs text-zinc-500 hover:text-zinc-900 mt-2 underline underline-offset-2"
                    >
                      {isExpanded ? "Verberg details" : "Acceptatiecriteria"}
                    </button>
                    {isExpanded && (
                      <ul className="mt-3 space-y-1.5 text-sm text-zinc-700 list-disc pl-5">
                        {story.criteria.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
