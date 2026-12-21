/**
 * NexGrade - Calculator forms: GPA, CGPA and the GPA planner.
 * Results update on every edit, so there is no submit step. The arithmetic lives in
 * calc.js; the limits for each field (min, max, step) live in the HTML.
 */
(function () {
  'use strict';

  const { MAX_GPA, GRADE_POINTS, weightedAverage, planTarget, formatGpa } = window.NexCalc;
  const EMPTY_RESULT = '\u2013';

  const result = document.getElementById('result');
  const resultPanel = document.getElementById('result-panel');
  const resultNote = document.getElementById('result-note');
  const savedNote = document.getElementById('saved-note');
  const clearButton = document.getElementById('clear-entries');
  const undoBar = document.getElementById('undo-bar');
  const undoButton = document.getElementById('undo');

  // gpa fills the ring. Pass null when there is no result yet.
  // tone: '', 'success', 'warning' or 'danger'
  function showResult(gpa, note, tone = '', text = formatGpa(gpa)) {
    result.textContent = gpa === null ? EMPTY_RESULT : text;
    resultNote.textContent = note;
    resultPanel.classList.toggle('is-empty', gpa === null);
    resultPanel.dataset.tone = tone;
    resultPanel.style.setProperty('--fill', Math.min(gpa / MAX_GPA, 1));
  }

  /* --- Saved entries: kept in localStorage, so they never leave the browser --- */
  function loadEntries(form) {
    try {
      return JSON.parse(localStorage.getItem(form.dataset.storageKey));
    } catch (e) {
      return null; // storage is blocked, or the saved text is damaged
    }
  }

  // Pass null to forget the saved entries.
  function saveEntries(form, entries) {
    let saved = false;
    try {
      if (entries) {
        localStorage.setItem(form.dataset.storageKey, JSON.stringify(entries));
        saved = true;
      } else {
        localStorage.removeItem(form.dataset.storageKey);
      }
    } catch (e) {
      // Storage is blocked or full: the calculator still works without saving.
    }
    savedNote.hidden = !saved;
    clearButton.disabled = !entries;
  }

  /* --- Undo: offered until the next edit, so it can never discard newer changes --- */
  let undoAction = null;

  function offerUndo(message, action) {
    undoAction = action;
    document.getElementById('undo-message').textContent = message;
    undoBar.hidden = false;
    // The button that was pressed is now gone or disabled, so move focus here.
    undoButton.focus({ preventScroll: true });
  }

  function hideUndo() {
    undoAction = null;
    undoBar.hidden = true;
  }

  undoButton.addEventListener('click', () => {
    const action = undoAction;
    hideUndo();
    action();
    clearButton.focus();
  });

  /* --- Field errors --- */
  let errorCount = 0;

  function linkErrors(container) {
    container.querySelectorAll('.field-error').forEach(error => {
      const cell = error.closest('.cell');
      const control = cell.matches('fieldset') ? cell : cell.querySelector('input');
      error.id = `field-error-${++errorCount}`;
      control.setAttribute('aria-describedby', error.id);
    });
  }

  // A control is an <input>, or a <fieldset> of radio buttons (the grade).
  function getValue(control) {
    if (!control.matches('fieldset')) return control.value;
    const checked = control.querySelector(':checked');
    return checked ? checked.value : '';
  }

  function isBlank(control) {
    return getValue(control).trim() === '' && !control.validity.badInput;
  }

  // Describes a value that is present but not allowed; '' when there is no problem.
  function invalidMessage(control) {
    const { validity } = control;
    if (validity.badInput) return 'Enter a number';
    if (validity.rangeOverflow) return `Must be ${control.max} or less`;
    if (validity.rangeUnderflow) return `Must be ${control.min} or more`;
    if (validity.stepMismatch) return control.step === '0.5' ? 'Use whole or half credits' : 'Use up to 2 decimals';
    return '';
  }

  function showError(control, message) {
    control.closest('.cell').querySelector('.field-error').textContent = message;
    control.setAttribute('aria-invalid', String(message !== ''));
  }

  /* --- GPA and CGPA: a list of rows, each with credits and points --- */
  function initRowCalculator(form) {
    const noun = form.dataset.rowNoun;
    const initialRows = Number(form.dataset.initialRows);
    const container = document.getElementById('rows');
    const template = document.getElementById('row-template');
    const emptyNote = resultNote.textContent;

    const field = (row, name) => row.querySelector(`[data-field="${name}"]`);
    const rows = () => Array.from(container.children);
    const numbers = row => [field(row, 'credits'), field(row, 'points')];
    let gradeGroups = 0;
    const count = n => `${n} ${noun.toLowerCase()}${n === 1 ? '' : 's'}`;

    function appendRow(entry) {
      container.append(template.content.cloneNode(true));
      const row = container.lastElementChild;
      const points = field(row, 'points');
      linkErrors(row);
      gradeGroups++;
      points.querySelectorAll('input').forEach(radio => { radio.name = `grade-${gradeGroups}`; });
      if (!entry) return;
      field(row, 'name').value = entry.name || '';
      field(row, 'credits').value = entry.credits || '';
      if (points.matches('fieldset')) {
        points.querySelectorAll('input').forEach(radio => { radio.checked = radio.value === entry.points; });
      } else {
        points.value = entry.points || '';
      }
      // Point out a restored value that is not allowed straight away
      numbers(row).forEach(control => { control.dataset.visited = 'true'; });
    }

    function readEntries() {
      return rows().map(row => ({
        name: field(row, 'name').value,
        credits: field(row, 'credits').value,
        points: getValue(field(row, 'points'))
      }));
    }

    function setRows(entries) {
      container.replaceChildren();
      entries.forEach(appendRow);
      refresh();
    }

    const blankRows = () => Array(initialRows).fill(null);

    function isStarted(row) {
      return !isBlank(field(row, 'name')) || !numbers(row).every(isBlank);
    }

    function isComplete(row) {
      return numbers(row).every(control => !isBlank(control) && invalidMessage(control) === '');
    }

    function renumber() {
      const all = rows();
      all.forEach((row, index) => {
        const title = `${noun} ${index + 1}`;
        row.setAttribute('aria-label', title);
        field(row, 'title').textContent = `${title} name`;
        field(row, 'name').placeholder = title;

        const remove = field(row, 'delete');
        remove.setAttribute('aria-label', `Delete ${title}`);
        remove.disabled = all.length === 1;
      });
    }

    // Errors wait until the person has left the field, or the row for missing values.
    function updateErrors(row) {
      numbers(row).forEach(control => {
        let message = '';
        if (control.dataset.visited) message = invalidMessage(control);
        if (row.dataset.visited && isStarted(row) && isBlank(control)) message = control.dataset.missing;
        showError(control, message);
      });
    }

    function updateCreditPicks(row) {
      const credits = field(row, 'credits').value;
      row.querySelectorAll('[data-credits]').forEach(button => {
        button.setAttribute('aria-pressed', String(credits !== '' && Number(credits) === Number(button.dataset.credits)));
      });
    }

    function readRow(row) {
      const points = field(row, 'points');
      return {
        credits: Number(field(row, 'credits').value),
        points: points.matches('fieldset') ? GRADE_POINTS[getValue(points)] : Number(points.value)
      };
    }

    function refresh() {
      renumber();
      rows().forEach(row => {
        updateErrors(row);
        updateCreditPicks(row);
      });

      const started = rows().filter(isStarted);
      saveEntries(form, started.length ? readEntries() : null);

      const complete = started.filter(isComplete);
      const items = complete.map(readRow);
      const average = weightedAverage(items);
      const unfinished = started.length - complete.length;
      if (average === null) {
        showResult(null, emptyNote);
        return;
      }
      const credits = items.reduce((sum, item) => sum + item.credits, 0);
      let note = `${credits} credits from ${count(complete.length)}.`;
      // VIT's official conversion (Academic Regulations 5.0)
      if (noun === 'Semester') note = `Equal to ${(Number(formatGpa(average)) * 10).toFixed(1)}%. ${note}`;
      if (unfinished) note += ` ${count(unfinished)} not counted yet.`;
      showResult(average, note, unfinished ? 'warning' : '');
    }

    document.getElementById('add-row').addEventListener('click', () => {
      hideUndo();
      appendRow();
      refresh();
    });

    container.addEventListener('click', event => {
      // Select a tapped grade here: when the browser does it, focusing the hidden radio
      // button can make the page jump. Keyboard selection clicks the radio itself.
      const grade = event.target.closest('.choice') && event.target.closest('label');
      if (grade) {
        const radio = grade.querySelector('input');
        event.preventDefault();
        radio.checked = true;
        radio.focus({ preventScroll: true });
        radio.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }

      const pick = event.target.closest('[data-credits]');
      if (pick) {
        const credits = field(pick.closest('.calc-row'), 'credits');
        credits.value = pick.dataset.credits;
        credits.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }

      const remove = event.target.closest('[data-field="delete"]');
      if (!remove) return;
      const row = remove.closest('.calc-row');
      const before = readEntries();
      const title = field(row, 'name').value.trim() || row.getAttribute('aria-label');
      row.remove();
      refresh();
      offerUndo(`${title} deleted.`, () => setRows(before));
    });

    container.addEventListener('focusout', event => {
      const control = event.target.closest('[data-field]');
      if (!control) return;
      control.dataset.visited = 'true';
      updateErrors(control.closest('.calc-row'));
    });

    // A row has been left once something outside it is used. Focus alone is not enough:
    // Safari does not focus buttons when they are tapped.
    let activeRow = null;
    function trackRow(event) {
      const row = event.target.closest('.calc-row');
      if (activeRow && row !== activeRow) {
        activeRow.dataset.visited = 'true';
        updateErrors(activeRow);
      }
      activeRow = row;
    }
    document.addEventListener('focusin', trackRow);
    document.addEventListener('click', trackRow);

    clearButton.addEventListener('click', () => {
      const before = readEntries();
      setRows(blankRows());
      offerUndo('Entries cleared.', () => setRows(before));
    });

    form.addEventListener('input', () => {
      hideUndo();
      refresh();
    });
    form.addEventListener('submit', event => event.preventDefault());

    const saved = loadEntries(form);
    setRows(Array.isArray(saved) && saved.length ? saved : blankRows());
  }

  /* --- GPA planner --- */
  function initPlanner(form) {
    const [currentCgpa, currentCredits, targetCgpa, futureCredits] =
      ['current-cgpa', 'current-credits', 'target-cgpa', 'future-credits'].map(id => document.getElementById(id));
    const inputs = [currentCgpa, currentCredits, targetCgpa, futureCredits];
    const emptyNote = resultNote.textContent;

    const readEntries = () => Object.fromEntries(inputs.map(input => [input.id, input.value]));

    function setEntries(entries) {
      inputs.forEach(input => {
        input.value = entries[input.id] || '';
        input.dataset.visited = 'true';
      });
      refresh();
    }

    function updateErrors() {
      inputs.forEach(input => showError(input, input.dataset.visited ? invalidMessage(input) : ''));
    }

    function refresh() {
      // A first-semester student has no CGPA yet.
      const isNewStudent = !isBlank(currentCredits) && Number(currentCredits.value) === 0;
      currentCgpa.required = !isNewStudent;

      updateErrors();
      saveEntries(form, inputs.every(isBlank) ? null : readEntries());

      if (!form.checkValidity()) {
        const invalid = inputs.some(input => invalidMessage(input) !== '');
        showResult(null, invalid ? 'One of the values is not allowed.' : emptyNote, invalid ? 'warning' : '');
        return;
      }

      const future = Number(futureCredits.value);
      const target = Number(targetCgpa.value);
      const plan = planTarget({
        currentCgpa: isNewStudent ? 0 : Number(currentCgpa.value),
        currentCredits: Number(currentCredits.value),
        targetCgpa: target,
        futureCredits: future
      });
      const required = plan.requiredGpa;

      switch (plan.status) {
        case 'impossible':
          showResult(MAX_GPA, `Not possible in ${future} credits. The best CGPA you can reach is ${plan.bestCgpa.toFixed(2)}.`, 'danger', '> 10');
          break;
        case 'secured':
          showResult(required, `Your target is safe, whatever you score in the next ${future} credits.`, 'success');
          break;
        case 'maintain':
          showResult(required, `You are at or above your target. Average at least this over ${future} credits to stay there.`, 'success');
          break;
        default:
          showResult(required, `Average at least this over your next ${future} credits to reach ${target}.`, 'success');
      }
    }

    form.addEventListener('focusout', event => {
      event.target.dataset.visited = 'true';
      updateErrors();
    });

    clearButton.addEventListener('click', () => {
      const before = readEntries();
      setEntries({});
      offerUndo('Entries cleared.', () => setEntries(before));
    });

    form.addEventListener('input', () => {
      hideUndo();
      refresh();
    });
    form.addEventListener('submit', event => event.preventDefault());

    linkErrors(form);
    setEntries(loadEntries(form) || {});
  }

  const rowForm = document.getElementById('row-form');
  const goalForm = document.getElementById('goal-form');
  if (rowForm) initRowCalculator(rowForm);
  if (goalForm) initPlanner(goalForm);
})();
