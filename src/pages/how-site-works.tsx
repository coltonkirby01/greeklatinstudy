import {
  EASY_RECALL_LIMIT_MS,
  HARD_RECALL_START_MS,
  INITIAL_AUTO_WRONG_REVIEWS,
  RECENT_AUTO_GRADE_WINDOW,
} from "../features/study/session-review";
import { ADAPTIVE_PROFILES } from "../features/study/adaptive-settings";
import "./how-site-works.css";

const coveragePercent = Math.round(ADAPTIVE_PROFILES[2].coverageMultiplier * 100);
const diverseCoveragePercent = Math.round(ADAPTIVE_PROFILES[1].coverageMultiplier * 100);
const concentratedCoveragePercent = Math.round(ADAPTIVE_PROFILES[3].coverageMultiplier * 100);
const easySeconds = EASY_RECALL_LIMIT_MS / 1_000;
const hardSeconds = HARD_RECALL_START_MS / 1_000;

/**
 * User-facing explanation of consequential study behavior.
 *
 * MAINTENANCE INVARIANT: when an agent changes study/session/timer/grading/
 * progress or pronunciation/audio behavior in a way a learner would notice,
 * update this guide in the same change. Keep implementation-linked numbers
 * sourced from shared constants rather than duplicating them here whenever
 * practical.
 */
export function HowSiteWorks() {
  return (
    <details className="site-guide panel-surface">
      <summary>How this site works</summary>
      <div className="site-guide-body">
        <p className="site-guide-intro">The study apps keep long-term memory for each card while also showing live progress for the page visit you are currently studying. The sections below explain the parts that materially affect what you see and how cards are chosen.</p>

        <details className="site-guide-section">
          <summary>Immersive Reader</summary>
          <div><p>Follow the original Greek or Latin text while your browser narrates a prepared English translation. Highlights follow actual speech events, including phrases whose original words are nonadjacent. Select a phrase or word for contextual parsing; turn off the parsing or English text for a more immersive session. Pause stops the current cue and Play restarts that cue. Voice availability and naturalness depend on your device; no course-audio credits are used.</p><p>The initial library contains prepared examples. Import a bilingual, aligned JSON passage using the provided format and preparation prompt. Imported passages and reading positions are stored in this browser, not your cloud account. The reader does not yet automatically translate arbitrary pasted source text.</p></div>
        </details>
        <details className="site-guide-section">
          <summary>Adaptive, Sequential, and Shuffle study</summary>
          <div>
            <h3>Adaptive</h3>
            <p>Adaptive study gives more attention to cards that need it. Priority is influenced by past Right/Wrong results, Easy/Medium/Hard ratings, response time, recency, current strength, whether a card is due, and whether it has been learned correctly before. The repetition control has three levels: <strong>1: Diverse</strong> favors breadth and fewer immediate repeats; <strong>2: Standard</strong> balances breadth and review; <strong>3: Concentrated</strong> gives more attention to recently Wrong or Hard cards. All three now use larger candidate pools, longer recent-card avoidance, gentler weighting of recent mistakes, and a penalty for repeated reviews of the same card within a session.</p>
            <p>Greek Lesson 1 includes a separate <strong>Letter types</strong> group with eight Classical Attic Greek classification cards: liquids, nasals, stops by place of articulation, stops by voicing and aspiration, sibilants, double consonants, vowels, and vowel quantity. Each card can be selected individually and studied in either direction. These text-only reference cards do not request generated audio.</p>
            <p>Greek Lesson 1 has three <strong>Breathings</strong> cards: rough breathing, smooth breathing, and breathing placement (including initial rho and upsilon). Lesson 2 has two sibling dropdowns: Accent marks (the three original marks) and Accent rules (four individually selectable cards on permitted accent positions, the antepenult and penult rules, and final acute-to-grave replacement). Open each category to select individual cards; new rule cards are text-only.</p>
            <p>Greek Lesson 10 has a separate <strong>Temporal Augments</strong> dropdown alongside Vocabulary and Endings, containing seven individually selectable §67 cards, one per resulting vowel or diphthong; recall the initial vowels or diphthongs that lengthen to it, including optional unchanged forms.</p>
            <p>Greek Lesson 6 has a separate <strong>Letter Changes</strong> group for three result-to-source cards derived from the existing §38 chart: ψ, ξ, and σ. The answer groups every contributing consonant or consonant cluster plus σ under its stem-ending type (labial, palatal, dental, πτ, or ττ), retaining the §38 chart classifications. The πτ and dental groups include Groton’s intermediate combinations: πτ + σ = πτσ (τ drops out); π + σ, and (τ, δ, θ) + σ = σσ (one σ drops out). These are individually selectable text-only cards; the original reference chart remains in the source data.</p>
            <p>Greek Lesson 15 includes ten source vocabulary entries for contract verbs and contracted futures, plus nine separate §92 <strong>Contractions</strong> cards. Each card prompts with one resulting vowel or diphthong (such as ει); the answer lists every vowel combination that yields that result (for ει: ε + ε and ε + ει). This is a dedicated Contractions group, not an Endings group; Lesson 15 still has no endings or grammar-paradigm cards. Lesson 16 includes twelve vocabulary entries and two third-declension ending charts (masculine/feminine and neuter); each chart has singular and plural columns and all five cases. These entries participate in the normal selectors, review histories, Stats, and Translation Helper. Lesson 17 adds four sigma-stem noun ending charts, four third-declension adjective ending charts, and eleven vocabulary entries. Lesson 18 adds six first-aorist active/middle ending charts (indicative, infinitive, imperative) and thirteen vocabulary entries. Third principal parts for thirty previously introduced verbs appear on their original vocabulary cards without resetting progress.</p>
            <p>Greek Groton Lesson 14 Endings keeps the first-person and second-person pronoun charts separate, and puts αὐτός third-person/intensive <strong>singular and plural forms together on one chart</strong>. The three gender columns are shared across eight case-and-number rows; no source forms are removed.</p>
            <h3>Initial coverage</h3>
            <p>Difficult cards may repeat during initial coverage, but they cannot crowd out unseen cards indefinitely. In the main Greek and Latin apps, Diverse forces complete first coverage by about {diverseCoveragePercent}% of the selected pool, Standard by {coveragePercent}%, and Concentrated by about {concentratedCoveragePercent}%, each rounded up. For example, with Standard and 20 selected cards, all 20 must receive a first review by the 22nd presentation in that session. Once every selected card has appeared, normal Adaptive selection takes over.</p>
            <p>The Current page visit panel's <strong>Words/forms left</strong> dropdown lists selected cards not yet seen during the current page visit. Clicking one queues that word or form to be shown next without changing its long-term history.</p>
            <h3>Confusables</h3>
            <p>Confusables is a separate card-order mode. It searches only the currently selected vocabulary cards for near-matching Latin/Greek spellings or shared English glosses, then deliberately quizzes those candidates, sometimes putting contrasting forms next to each other. The answer side names another potentially confusing form and explains whether the connection is a similar spelling or overlapping meaning. It does not change vocabulary content, import new dictionary entries, or create duplicate cards. If fewer than two eligible cards are found, broaden the selection; the mode falls back to ordinary review if the selection changes during a session.</p>
            <h3>Sequential</h3>
            <p>Sequential study follows the selected cards in their defined order and automatically wraps to the beginning after the last card without a completion gate. It does not use Adaptive priority to choose the next card.</p>
            <h3>Shuffle</h3>
            <p>Shuffle uses the same selected card pool as Sequential but randomizes the order. Every currently selected and available card appears exactly once before a new shuffle cycle begins. After the full pool has been covered, the site creates a fresh random order for the next cycle rather than repeating the same shuffle pattern. On every new Greek or Latin study page visit, the existing Start gate remains open even if Shuffle is selected or restored from saved preferences. After an explicit start, Shuffle continues automatically between cycles without a round-choice screen; explicit Pause and other safety interruptions still pause the timer. Skip and Back navigate without unexpectedly reopening Start, and opening the card-order menu does not trigger a premature click-to-pause overlay. When a Greek or Latin filter changes during Shuffle, an unchanged pool keeps its cycle, while a changed pool begins a fresh cycle with the retained on-screen card counted as already seen.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Visit completion and Visit mastery</summary>
          <div>
            <p>The live progress bar first shows <strong>Visit completion</strong>: the share of all currently selected cards reviewed at least once since this Greek or Latin page was loaded. All selected Dickinson vocabulary cards are available immediately, so its selected and available counts match. No mastery-based unlocking is required. When every selected card has been seen during that page visit, the same bar changes to <strong>Visit mastery</strong>.</p>
            <p>Visit mastery means the share of those selected cards that have received at least one <strong>Right</strong> answer during the current page visit. A hard reload or leaving and re-entering the study page starts this live progress at zero again. That reset affects only the on-page progress display; it does not erase saved reviews, mastery, scheduling, Stats, or long-term Adaptive memory. Changing filters changes the denominator to the cards currently selected.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Ever wrong, Marked hard, and page-visit review tools</summary>
          <div>
            <p>The Current page visit panel has expandable <strong>Ever wrong</strong> and <strong>Marked hard</strong> statistic tiles in place of the old standalone Wrong Bank. Each dropdown shows its counted selected cards from the current page visit, with their Greek or Latin prompt and English answer. Ever wrong includes any card answered Wrong during the visit even if subsequently answered Right; Marked hard includes any card rated Hard. Correcting a saved grade with Back updates the lists and counts. They reset on page reload or re-entry without erasing review history. <strong>Highest-Priority Review</strong> remains a separate long-term Adaptive review dropdown.</p>
            <p>Expand either Ever wrong or Marked hard and select <strong>Flash These</strong> to work through just those cards. At the end of Ever wrong, a completion gate offers Reflash all (the original Ever wrong group), Reflash wrong again (only cards graded Wrong in the most recent flash pass), or Return to main deck. If none were graded Wrong, the wrong-only choice is disabled. This can be repeated in successively smaller focused passes. Marked hard retains repeat/return choices. Both flash modes stay inside the same page and persistent study session; they do not create a new Stats session.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Automatic grade suggestions</summary>
          <div>
            <h3>Right / Wrong suggestion</h3>
            <p>The automatic correctness choice is a suggestion, not a final grade. For a card's first {INITIAL_AUTO_WRONG_REVIEWS} saved reviews in a particular study direction, the suggested result is Wrong. Beginning with the next attempt, the site looks at that same card's {RECENT_AUTO_GRADE_WINDOW} most recent saved reviews and suggests the majority result. This is per card and per study direction, not a judgment based on the last three different cards you studied.</p>
            <h3>Easy / Medium / Hard suggestion</h3>
            <p>Difficulty is suggested independently from active recall time: under {easySeconds.toFixed(2)} seconds is Easy, {easySeconds.toFixed(2)} through under {hardSeconds.toFixed(2)} seconds is Medium, and {hardSeconds.toFixed(2)} seconds or more is Hard. You can change either correctness or difficulty before saving.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Learner, Reviewer, and custom sessions</summary>
          <div>
            <h3>Permanent sessions</h3>
            <p>Greek and Latin each have one permanent <strong>Learner</strong> session and one permanent <strong>Reviewer</strong> session. They are session lanes for organizing study history and statistics; they are not separate users, accounts, or separate copies of your learning memory. These permanent sessions cannot be renamed or deleted.</p>
            <h3>Create a custom session</h3>
            <p>You can create additional study sessions whenever you want a separate Stats grouping—for example, a particular homework set, lesson, exam review, or study day. In the Greek or Latin flashcard toolbar, open the <strong>Session</strong> menu and choose <strong>Start new custom session</strong>. Persistent session history remains separate from the live page-visit Progress display.</p>
            <h3>Resume, rename, or delete a custom session</h3>
            <p>Previous explicit sessions can be resumed from the Session menu, and the Stats page can be used to continue a session as well. Custom sessions can be renamed in Stats so meaningful study periods are easy to recognize. They can also be deleted from Stats; deleting a custom session removes that session grouping and its contribution to Stats, but it does <strong>not</strong> erase the card mastery, scheduling, response-time evidence, or Adaptive learning memory earned while studying it.</p>
            <h3>Shared long-term memory</h3>
            <p>Changing between Learner, Reviewer, and custom sessions does not reset a card. Adaptive priority continues to use the card's long-term history, due state, speed, difficulty, and strength. Sessions organize and compare study periods without splitting the underlying learning record.</p>
            <h3>Warm-up</h3>
            <p>The optional personalized warm-up uses high-priority selected cards. Warm-up reviews improve long-term card memory and scheduling, but they are excluded from ranked session performance statistics and from the normal live study-progress count.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Directions and card selection</summary>
          <div>
            <h3>Forward and Reverse</h3>
            <p>When a deck supports both directions, Forward and Reverse keep separate review histories, mastery, response times, and scheduling. Success in one direction does not automatically count as success in the other. In the main Greek and Latin apps, the Forward/Reverse control is inside <strong>Choose cards</strong>. The response timer sits at the far right of the study toolbar so card-order and session controls read naturally from left to right.</p>
            <h3>Selected cards</h3>
            <p>Filters define the active study pool. They do not delete progress when a category is deselected. Adaptive, Sequential, Shuffle, live page-visit Progress, and Highest-Priority Review are restricted to the material currently selected and available.</p>
            <p><strong>Saved Cards</strong> is an expandable parent inside Choose cards. Open it to see the individual saved Greek or Latin cards and include or exclude them from the active study pool one at a time; the parent checkbox still selects or clears the saved-card group as a whole. Each saved-card row also has a red <strong>Deselect</strong> action on the right for removing that card from Saved Cards generally. That removal stays pending while the Saved Cards disclosure remains open, so the same row offers <strong>Reselect</strong> as an undo; closing the disclosure commits any removals. Saved-card membership is separate from the ordinary checkbox selection used for the cards currently being studied, so restoring a card to Saved Cards does not by itself add it to the active study pool.</p>
            <p>The Translation Helper supports Left/Right word navigation across line breaks, Shift+arrows or Shift+click phrase selection, Up/Down interpretation navigation, Enter to open analysis or inflection reference, S to save an unsaved vocabulary choice, and Escape to close analyses. Minimal, Standard and Advanced assistance modes control preview detail. Advanced case hints are heuristic, not a complete syntactic parse. Latin reference paradigms are generated from supported regular headwords; Greek references use indexed normalized forms (without accents or breathings). Next-word preloading is optional and rate-limited.</p>
            <p>Latin Translation Helper retrieves live analyses from Whitaker's Words Online. Some short forms or special pronouns may be omitted by the upstream site or formatted with an exceptional <code>X</code> entry. The Helper recognizes those source patterns and may retry a short-word lookup on the same site. If Whitaker still supplies no usable evidence, it reports a lookup failure rather than fabricating an entry or claiming a common Latin form is nonexistent.</p>
            <p><strong>Translation Helper Vocab</strong> is a separate selectable deck in both language apps for signed-in users. In the Translation Helper, a word lookup includes checkboxes for the genuine dictionary entry or sense you want to study. Grammatical analyses that differ only by case, number, tense, mood, voice, person, or other inflection are combined rather than becoming duplicate vocabulary choices. Saved lexical choices sync to the account, appear in this deck, and can be selected as a whole or one card at a time.</p>
            <p>Groton course cards show a concise lesson-and-section reference at the bottom of the answer face, for example <strong>Groton 6.38</strong>. Full existing source details are retained in the tooltip. Reconstructed Greek forms in Lessons 21–24 retain a print-verification notice even where the section number is confirmed; supplementary classifications are identified as such. Kubo and Translation Helper cards retain their own source attribution rather than receiving artificial Groton references. Every built-in card can also be selected or deselected individually in <strong>Choose cards</strong>. The lesson-specific Grammar rules dropdowns and All Grammar Rules quick-select group contain the twelve original quiz review cards and nineteen additional Groton noun-case-use cards through Lesson 24. Each case-use card has its own explanation and Groton section footer; the existing dative-of-possession card is filed under Lesson 14 (§88), retaining its original ID. Other quiz cards retain their quiz references. Expand all and Collapse all open or close the nested card dropdowns without changing their checkbox selections. Greek also has separate controls inside the Groton and Kubo groups. Related Groton grammar cards are grouped under shared family headings in both the lesson and All Endings menus: definite articles by gender, adjectives by declension, demonstratives by lemma, verb forms by tense/voice, reflexives by person, and participles by tense, with singular/plural or gender variants as individual cards. Multi-card group headings expand to their actual cards and select or deselect the entire group. If a heading merely repeats its sole card (including singular/plural wording such as Ending versus Endings), the individual card checkbox appears directly instead of an unnecessary dropdown. Greek quick-select vocabulary and endings expand by lesson, and alphabet case and punctuation expand to individual symbols. Dickinson vocabulary categories and subtypes expand to exact words (large groups use 25-card ranges). Partial group checkboxes reflect the actual card selection, including individual exclusions. All Groton course material is grouped under the top-level <strong>Greek Lessons (Groton)</strong> heading, with Lessons 1–18 beneath it. Greek Lessons 3–14 and 16–18 are organized around <strong>Vocabulary</strong> and <strong>Endings</strong>, while <strong>Lesson 15 has Vocabulary and Contractions</strong>, with no Endings heading; its Contractions dropdown contains nine individually selectable §92 result-to-source-pair cards; Lessons 13–14 teach demonstratives and personal pronouns; the full singular and plural case forms appear under Endings. Opening a lesson's Vocabulary heading shows its individual words immediately, with no extra “Vocabulary words” layer. <strong>New Testament Vocab (Kubo)</strong> remains a separate top-level vocabulary family from the Groton lessons, ordered from highest to lowest New Testament frequency. It is divided into parent bands of 1,000+, 500–999, 250–499, 150–249, 100–149, 75–99, 60–74, and 50–59 occurrences, and each band opens directly to its individual words. The answer side shows both the occurrence count and frequency rank. Kubo's separate John special-vocabulary lists are not imported unless a word also appears on the general frequency list. In both the Groton and Kubo exact-word dropdowns, each Greek entry also shows a compact one-word English gloss derived from that card's source meaning so the list can be scanned quickly. Greek paradigm cards remain source data but are not exposed in the active lesson menu. Dickinson's larger Latin vocabulary list can be selected by published frequency-rank bands such as <strong>1–50</strong> and <strong>51–100</strong>, with nested 10-rank ranges that open to exact individual cards. Every selected Dickinson card becomes available immediately, regardless of frequency rank or prior mastery.</p>
            <p>On the answer side of every built-in Greek and Latin card, press <strong>D</strong> or click <strong>Deselect card</strong> to mark that card for removal. The button changes to <strong>Deselected</strong>, but the current card stays visible and the Start gate does not reopen. When you press Space to Save &amp; Next, the grade is saved, that card is removed from the active Choose cards pool, and study continues directly to the next selected card. The exact checkbox in Choose cards reflects the same individual selection state. Reselecting that exact card restores it, and selecting any parent heading that contains the card restores all cards beneath that parent. There is no separate deselected-card list.</p>
            <h3>Dickinson vocabulary access</h3>
            <p>Dickinson has no locking or staged progression: selecting any frequency band, part of speech, or individual card makes that card available immediately in Adaptive, Sequential, and Shuffle. Existing reviews and mastery remain unchanged.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Timer, keyboard, Back, and Skip</summary>
          <div>
            <p>The response timer measures active time on the unrevealed question side and sits at the far right of the main Greek/Latin toolbar. It pauses when the tab or window is hidden or loses focus. While question-side timing is running, <strong>Z</strong> stops the timer and reopens the Start gate. Clicking anything on the page also pauses question-side timing and reopens the Start gate; the clicked page control can still open or change normally, but clicking the flashcard itself does not reveal it on that interrupting click. Revealing the answer stops the timer as well.</p>
            <p>Entering either main Greek or Latin card page leaves the question-side timer at zero behind the existing Start gate, regardless of card order. Changing filters or card order before the first Start does not start timing. Click Start, press Space, use the timer Play button, or explicitly begin a warm-up to start. During study, Space reveals the question and, after reveal, saves and advances. On the unrevealed question side, plain Enter uses <strong>Back</strong> when a preceding saved grade is available; after reveal, Enter toggles Right/Wrong. Keys 1, 2, and 3 choose Easy, Medium, and Hard; F flips between question and answer. On the visible answer side, D marks or unmarks the current card for deselection on the next Save &amp; Next. S saves or unsaves a card, and A controls audio when audio is available—even after revealing the answer and flipping back to the question. Audio from the answer remains unavailable before Reveal. Text-entry fields keep normal typing behavior.</p>
            <p><strong>Back</strong> truly undoes the preceding saved grade and lets you replace it without double-counting the review. <strong>Skip</strong> advances without recording a grade or improving accuracy.</p>
            <p><strong>Continuous study:</strong> Sequential and Shuffle both continue automatically through successive passes of the selected, available pool, without opening a completion gate or requiring a new session. Sequential returns to the first card; Shuffle starts a newly randomized cycle. Visit completion and mastery remain visible as progress measurements, not interruptions. For targeted revisits of missed cards, use the separate Ever wrong flash feature; its end-of-flash choices remain available.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Progress and Stats</summary>
          <div>
            <h3>Current page visit beside the flashcards</h3>
            <p>The Current page visit panel beside the Greek and Latin cards describes the loaded page visit, not your lifetime history and not the full lifetime of the persistent Learner, Reviewer, or custom session. It starts over when the study page is hard-reloaded or re-entered. Its <strong>Currently Selected</strong> dropdown lists the active cards. Unchecking a card there removes it from the active pool but leaves that row visible and unchecked until the dropdown is collapsed; opening it again refreshes the list to the current selection. The panel also includes reviews, distinct cards reviewed, accuracy, cards answered Wrong, cards marked Hard, average response time, cards answered Right at least once, best streak, and the Visit completion / Visit mastery bar for that loaded visit.</p>
            <p>The flashcard app and Current page visit panel share the same vertical row height when the page-visit dropdowns are closed, instead of the flashcard panel keeping a separate taller minimum height.</p>
            <h3>Choose what Stats analyzes</h3>
            <p>Open your profile page and follow the <strong>Stats</strong> link to analyze your saved Greek and Latin study history. Its session selector can show <strong>all sessions</strong>, one session by itself, or any combination of sessions. The scores, card analysis, trends, and review history shown below the selector all follow that chosen scope. This makes it possible to compare a custom session with Learner or Reviewer, combine several study periods, or return to your complete history.</p>
            <h3>What Stats measures</h3>
            <p>Stats includes overall, Greek, and Latin proficiency; session scores; accuracy and review volume; response time; reviewed-card difficulty; mastery; streak information; and card-level performance. <strong>Session score is now accuracy only:</strong> the percentage of saved reviews answered Right in that session. Speed and card difficulty remain visible for analysis but do not raise or lower a session score. The separate proficiency scores still use broader long-term performance evidence.</p>
            <h3>Sessions in Stats</h3>
            <p>Each permanent or custom session has its own Stats scope. Custom sessions can be renamed, continued, or deleted there. Learner and Reviewer remain permanent. Session-level Stats are organizational: the site's long-term Adaptive memory continues across all of them unless learning data itself is explicitly changed.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Accounts and cloud sync</summary>
          <div>
            <p>When signed in, progress, sessions, saved cards, Translation Helper texts and vocabulary choices, timing, and review history synchronize with your private account so the same learning state can continue on another device. Guest study can work locally on the current device, but cloud synchronization requires an account. To pick up a named workspace on another device, sign in with the same account and select that workspace from its menu.</p>
            <p>Signing in does not create separate learning histories for Learner, Reviewer, or custom sessions. Those sessions all belong to the same account and share the same underlying long-term card memory.</p>
          </div>
        </details>

        <details className="site-guide-section">
          <summary>Greek and Latin pronunciation/audio</summary>
          <div>
            <h3>Greek</h3>
            <p>Greek cards preserve the written accents and other orthographic marks supplied by the course source. The pronunciation layer keeps a Classical Attic pronunciation representation, including the distinction among acute, grave, and circumflex accents. ElevenLabs is a practical speech approximation and cannot reproduce reconstructed Ancient Greek pitch accent with complete phonetic precision.</p>
            <h3>Latin</h3>
            <p>Latin Grammar (Henle) includes active and passive indicative paradigms and a 20-card subjunctive set: Active and Passive Present and Imperfect remain separate by conjugation (1–4), while Active Perfect, Active Pluperfect, Passive Perfect, and Passive Pluperfect each place conjugations 1–4 together on one card. It also includes adjective cards for <em>magnus, -a, -um</em> (three separate genders), <em>gravis, -e</em> (Rule 78: two terminations), <em>ācer, ācris, ācre</em> (Rule 80: three terminations), and <em>dīligēns, dīligentis</em> (Rule 82: one termination); and a four-card Participles deck covering present active, perfect passive, future active, and future passive formation. The present active participle declines as a third-declension adjective of one termination. Latin grammar paradigms use a broad, normalized <strong>Medieval Latin</strong> pronunciation designed for scholastic theology, philosophy, and general medieval reading. It is informed principally by Rigg and Stotz rather than tied to one narrow regional accent. Stem/ending dashes are visual teaching marks and are not spoken. Macrons remain on the cards and help preserve inherited stress where useful, but the Medieval Latin audio does not treat Classical vowel length as a phonemic contrast.</p>
            <h3>Shared audio cache</h3>
            <p>Generated Greek and Latin card audio is stored in the shared Supabase cache. Replaying an existing recording uses that cached MP3 and does not spend new generation credits. The audio button uses <strong>A</strong> as its keyboard shortcut when an audio recording is available for the visible card.</p>
          </div>
        </details>
      </div>
    </details>
  );
}
