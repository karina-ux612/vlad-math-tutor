(function () {
  const cfg = window.VLAD_CONFIG || {};
  const subjects = window.DIAGNOSTIC_SUBJECTS || [];
  const testsMap = window.DIAGNOSTIC_TESTS || {};

  const screens = {
    landing: document.getElementById("landing-view"),
    subjects: document.getElementById("subjects-view"),
    grades: document.getElementById("grades-view"),
    quiz: document.getElementById("quiz-view"),
    result: document.getElementById("result-view"),
    pricing: document.getElementById("pricing-view"),
    about: document.getElementById("about-view")
  };

  let currentScreen = "landing";
  let selectedSubject = null;
  let currentTest = null;
  let preparedQuestions = [];
  let currentIndex = 0;
  let userAnswers = [];
  let lastReportText = "";
  let backFromQuizScreen = "subjects";

  const HASH_TO_SCREEN = {
    "": "landing",
    "#top": "landing",
    "#home": "landing",
    "#diag": "subjects",
    "#pricing": "pricing",
    "#about": "about"
  };

  const SCREEN_TO_HASH = {
    landing: "#home",
    subjects: "#diag",
    pricing: "#pricing",
    about: "#about"
  };

  function updateActiveNav(screenName) {
    const activeKey =
      screenName === "grades" || screenName === "quiz" || screenName === "result"
        ? "subjects"
        : screenName;
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-nav") === activeKey);
    });
  }

  // Плавное переключение экранов (fade + translate)
  function goToScreen(nextName, opts = {}) {
    if (!screens[nextName] || nextName === currentScreen) return;
    const prevEl = screens[currentScreen];
    const nextEl = screens[nextName];

    if (!opts.skipHash && SCREEN_TO_HASH[nextName] && window.location.hash !== SCREEN_TO_HASH[nextName]) {
      try {
        history.pushState(null, "", SCREEN_TO_HASH[nextName]);
      } catch (_) {}
    }

    updateActiveNav(nextName);
    prevEl.classList.remove("is-visible");
    prevEl.classList.add("is-leaving");

    setTimeout(() => {
      prevEl.classList.add("hidden");
      prevEl.classList.remove("is-leaving");

      nextEl.classList.remove("hidden");
      window.scrollTo({ top: 0, behavior: "smooth" });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          nextEl.classList.add("is-visible");
        });
      });
      currentScreen = nextName;
    }, 220);
  }

  function initConfig() {
    const workNote = document.getElementById("hero-work-note");
    if (workNote && cfg.workHoursNote) workNote.textContent = cfg.workHoursNote;

    const footerCopy = document.getElementById("footer-copy");
    if (footerCopy && cfg.tutorName && cfg.city) {
      footerCopy.textContent = `${cfg.tutorName} · ${cfg.city}`;
    }

    if (cfg.vkUrl) {
      document.querySelectorAll("[data-vk-link]").forEach((el) => {
        el.href = cfg.vkUrl;
      });
    }

    if (cfg.vkGroupUrl) {
      document.querySelectorAll("[data-vk-group-link]").forEach((el) => {
        el.href = cfg.vkGroupUrl;
      });
    }
  }

  function shuffleOptions(question) {
    const tagged = question.options.map((text, idx) => ({
      text,
      isCorrect: idx === question.correct
    }));
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
    }
    return { ...question, shuffledOptions: tagged };
  }

  // Шаг 1: Отрисовка направлений (после нажатия кнопки на главной)
  function renderSubjects() {
    const grid = document.getElementById("subjects-grid");
    grid.innerHTML = subjects
      .map(
        (s) => `
      <button class="subject-card ${s.featured ? "featured" : ""}" type="button" data-subject-id="${s.id}">
        <div>
          <span class="subject-badge">${s.badge}</span>
          <h3>${s.title}</h3>
          <p>${s.subtitle}</p>
        </div>
        <span class="subject-arrow">${s.grades ? "Выбрать класс →" : "Начать тест →"}</span>
      </button>
    `
      )
      .join("");
  }

  // Шаг 2: Отрисовка классов (4–6 для Математики, 7–11 для Алгебры/Геометрии)
  function openSubject(subjectId) {
    const subj = subjects.find((s) => s.id === subjectId);
    if (!subj) return;
    selectedSubject = subj;

    if (subj.directTestId) {
      backFromQuizScreen = "subjects";
      startTest(subj.directTestId);
      return;
    }

    document.getElementById("grades-title").textContent = `${subj.title} — выберите класс`;
    document.getElementById("grades-sub").textContent = subj.subtitle;

    const grid = document.getElementById("grades-grid");
    grid.innerHTML = subj.grades
      .map(
        (g) => `
      <button class="grade-card" type="button" data-test-id="${g.testId}">
        <span class="grade-num">${g.label}</span>
        <p class="grade-hint">${g.hint}</p>
        <span class="subject-arrow">Пройти тест →</span>
      </button>
    `
      )
      .join("");

    goToScreen("grades");
  }

  function startTest(testId) {
    const found = testsMap[testId];
    if (!found) return;
    currentTest = found;
    preparedQuestions = found.questions.map(shuffleOptions);
    currentIndex = 0;
    userAnswers = [];
    renderQuestion(false);
    goToScreen("quiz");
  }

  function renderQuestion(animate) {
    const card = document.getElementById("quiz-card");
    const apply = () => {
      const q = preparedQuestions[currentIndex];
      const total = preparedQuestions.length;

      document.getElementById("quiz-counter").textContent = `Вопрос ${currentIndex + 1} из ${total}`;
      document.getElementById("quiz-progress").style.width = `${(currentIndex / total) * 100}%`;
      document.getElementById("quiz-test-title").textContent = currentTest.title;
      document.getElementById("quiz-topic").textContent = q.topic;
      document.getElementById("quiz-prompt").textContent = q.prompt;

      const optionsEl = document.getElementById("quiz-options");
      optionsEl.innerHTML = "";
      q.shuffledOptions.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn";
        btn.textContent = opt.text;
        btn.addEventListener("click", () => handleAnswer(idx));
        optionsEl.appendChild(btn);
      });
    };

    if (!animate) {
      apply();
      return;
    }

    card.classList.add("q-fade");
    setTimeout(() => {
      apply();
      card.classList.remove("q-fade");
    }, 180);
  }

  function handleAnswer(selectedIndex) {
    const q = preparedQuestions[currentIndex];
    const chosen = selectedIndex !== null ? q.shuffledOptions[selectedIndex] : null;
    const correctOpt = q.shuffledOptions.find((o) => o.isCorrect);

    userAnswers.push({
      topic: q.topic,
      prompt: q.prompt,
      isGeometry: Boolean(q.isGeometry),
      isCorrect: Boolean(chosen && chosen.isCorrect),
      chosenText: chosen ? chosen.text : "Пропущено («Не знаю»)",
      correctText: correctOpt ? correctOpt.text : "",
      explanation: q.explanation
    });

    currentIndex += 1;
    if (currentIndex < preparedQuestions.length) {
      renderQuestion(true);
    } else {
      renderResults();
      goToScreen("result");
    }
  }

  function renderResults() {
    const total = userAnswers.length;
    const correctCount = userAnswers.filter((a) => a.isCorrect).length;
    const ratio = total ? correctCount / total : 0;

    const geoQuestions = userAnswers.filter((a) => a.isGeometry);
    const geoCorrect = geoQuestions.filter((a) => a.isCorrect).length;
    const hasGeoThreshold = typeof currentTest.geometryThreshold === "number" && geoQuestions.length > 0;
    const failedGeo = hasGeoThreshold && geoCorrect < currentTest.geometryThreshold;

    const levelEl = document.getElementById("result-level");
    const headingEl = document.getElementById("result-heading");
    const summaryEl = document.getElementById("result-summary");

    levelEl.className = "result-badge";
    if (ratio >= 0.85 && !failedGeo) {
      levelEl.classList.add("level-ok");
      levelEl.textContent = "Уверенная база";
      headingEl.textContent = "Хороший результат! Осталось докрутить детали";
      summaryEl.textContent =
        "Базовые темы держатся уверенно. На полной диагностике проверим сложные задания, чтобы выйти на максимум.";
    } else if (ratio >= 0.5 && !failedGeo) {
      levelEl.classList.add("level-warn");
      levelEl.textContent = "Есть точечные пробелы";
      headingEl.textContent = "Основа есть, но баллы теряются на ловушках";
      summaryEl.textContent =
        "Несколько тем проседают — именно на них теряется оценка. Их реально закрыть за 4–6 недель системных занятий.";
    } else {
      levelEl.classList.add("level-danger");
      levelEl.textContent = "Высокий риск потери баллов";
      headingEl.textContent = "Найдены критические пробелы — важно не откладывать";
      summaryEl.textContent =
        "Все эти темы типовые: их можно спокойно разобрать по шагам, если начать подготовку сейчас.";
    }

    document.getElementById("result-score").textContent = `${correctCount} / ${total}`;

    const geoBox = document.getElementById("geometry-box");
    const geoAlert = document.getElementById("geometry-alert");
    if (hasGeoThreshold) {
      geoBox.hidden = false;
      document.getElementById("result-geometry").textContent = `${geoCorrect} / ${geoQuestions.length}`;
      if (failedGeo) {
        geoAlert.classList.remove("hidden");
        geoAlert.innerHTML =
          "<strong>Внимание по правилам ОГЭ ФИПИ:</strong> для сдачи экзамена нужно решить минимум <strong>2 задачи по геометрии</strong>. " +
          `В этом тесте решено ${geoCorrect} из ${geoQuestions.length}. Если не закрыть геометрию, за весь экзамен ставят «2».`;
      } else {
        geoAlert.classList.add("hidden");
      }
    } else {
      geoBox.hidden = true;
      geoAlert.classList.add("hidden");
    }

    const weakTopics = userAnswers.filter((a) => !a.isCorrect).map((a) => a.topic);
    const strongTopics = userAnswers.filter((a) => a.isCorrect).map((a) => a.topic);

    // Персональный анализ для родителей и ученика
    let formatRec = "";
    let timelineRec = "";
    let focusRec = "";

    if (ratio >= 0.85 && !failedGeo) {
      formatRec = "Оптимальный формат — индивидуальные занятия с акцентом на сложные задачи и вторую часть экзамена, либо продвинутая мини-группа.";
      timelineRec = "Уже через 1–2 недели занятий выстроим чёткую стратегию решения сложных заданий и уберём случайные потери баллов.";
      focusRec = weakTopics.length
        ? `Точечно докрутить: ${weakTopics.join(", ")}. База отличная.`
        : "Ошибок в базовом срезе нет — можно сразу переходить к заданиям повышенной сложности.";
    } else if (ratio >= 0.5 && !failedGeo) {
      formatRec = "Подойдут системные занятия 2 раза в неделю — индивидуально или в мини-группе по уровню (3–4 ученика), чтобы спокойно закрыть пробелы.";
      timelineRec = "Первые заметные улучшения и уверенность в типовых задачах появятся уже через 2–3 недели, а полное закрытие найденных тем займёт ориентировочно 4–6 недель.";
      focusRec = `В первую очередь нужно подтянуть: ${weakTopics.join(", ")}.`;
    } else {
      formatRec = "Лучше начать с индивидуального формата или полной диагностики, чтобы без спешки и стресса восстановить фундамент по шагам.";
      timelineRec = "Через 2–3 недели регулярной работы закроем базовые ошибки и уйдёт страх перед задачами; далее планомерно выйдем на уверенный результат.";
      focusRec = failedGeo
        ? `Срочный приоритет — геометрия (минимум 2 задачи для сдачи ОГЭ), а также: ${weakTopics.join(", ")}.`
        : `Нужно вернуться к базе и разобрать: ${weakTopics.join(", ")}.`;
    }

    const analysisGrid = document.getElementById("analysis-grid");
    analysisGrid.innerHTML = `
      <div class="analysis-item">
        <strong>Сильные стороны</strong>
        <p>${strongTopics.length ? strongTopics.join(", ") : "Пока есть трудности в базовых темах — это нормально, всё поправимо."}</p>
      </div>
      <div class="analysis-item">
        <strong>Откуда нужно догонять</strong>
        <p>${focusRec}</p>
      </div>
      <div class="analysis-item">
        <strong>Удобный формат работы</strong>
        <p>${formatRec}</p>
      </div>
      <div class="analysis-item">
        <strong>Ориентир по срокам</strong>
        <p>${timelineRec}</p>
      </div>
    `;

    lastReportText = [
      `Здравствуйте, Владислав Алексеевич! Прошли входную диагностику на сайте.`,
      `Тест: ${currentTest.title}`,
      `Результат: ${correctCount} из ${total}`,
      hasGeoThreshold ? `Геометрия: ${geoCorrect} из ${geoQuestions.length}` : null,
      weakTopics.length ? `Темы с ошибками: ${weakTopics.join(", ")}` : "Ошибок нет — хотим усложнить программу.",
      `Хотим уточнить детали и записаться на полную диагностику.`
    ]
      .filter(Boolean)
      .join("\n");

    const vkDiagBtn = document.getElementById("btn-vk-diag");
    const targetUrl = cfg.vkUrl || "https://vk.me/club241645821";
    vkDiagBtn.href = targetUrl;
    vkDiagBtn.onclick = () => {
      copyReport("Результат скопирован! Просто вставьте его в открывшемся диалоге с группой ВК.");
    };

    document.getElementById("copy-status").textContent = "";

    const listEl = document.getElementById("breakdown-list");
    listEl.innerHTML = userAnswers
      .map(
        (a, idx) => `
      <article class="breakdown-item ${a.isCorrect ? "is-ok" : "is-bad"}">
        <div class="breakdown-head">
          <span class="breakdown-topic">${idx + 1}. ${a.topic}</span>
          <span class="breakdown-status">${a.isCorrect ? "Верно" : "Пробел"}</span>
        </div>
        <p class="breakdown-q">${a.prompt}</p>
        <p class="breakdown-answers">
          Ваш ответ: <strong>${a.chosenText}</strong>${a.isCorrect ? "" : ` · Верный ответ: <strong>${a.correctText}</strong>`}
        </p>
        <p class="breakdown-exp">${a.explanation}</p>
      </article>
    `
      )
      .join("");
  }

  function copyReport(customMessage) {
    const statusEl = document.getElementById("copy-status");
    const msg = customMessage || "Результат скопирован — вставьте его в сообщение Владиславу Алексеевичу.";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(lastReportText)
        .then(() => {
          statusEl.textContent = msg;
        })
        .catch(() => {
          statusEl.textContent = lastReportText;
        });
    } else {
      statusEl.textContent = lastReportText;
    }
  }

  // Интерактивная двухфазная математическая сцена
  function initMathStage() {
    const stage = document.getElementById("math-stage");
    if (!stage) return;

    const slides = Array.from(stage.querySelectorAll(".stage-slide"));
    const dots = Array.from(stage.querySelectorAll(".stage-dot"));
    if (slides.length < 2) return;

    let currentSlide = 0;
    let timerId = null;

    function setSlide(index) {
      currentSlide = index % slides.length;
      slides.forEach((s, i) => s.classList.toggle("is-active", i === currentSlide));
      dots.forEach((d, i) => d.classList.toggle("is-active", i === currentSlide));
    }

    function scheduleNext() {
      clearTimeout(timerId);
      const delay = currentSlide === 0 ? 5800 : 7200;
      timerId = setTimeout(() => {
        setSlide(currentSlide + 1);
        scheduleNext();
      }, delay);
    }

    dots.forEach((dot) => {
      dot.addEventListener("click", () => {
        setSlide(Number(dot.getAttribute("data-goto-slide")));
        scheduleNext();
      });
    });

    stage.addEventListener("mousemove", (e) => {
      const rect = stage.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
      const y = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
      stage.style.transform = `perspective(900px) rotateY(${x * 0.4}deg) rotateX(${-y * 0.4}deg)`;
    });

    stage.addEventListener("mouseleave", () => {
      stage.style.transform = "none";
    });

    scheduleNext();
  }

  // Глобальные клики
  document.addEventListener("click", (e) => {
    const screenBtn = e.target.closest("[data-go-screen]");
    if (screenBtn) {
      goToScreen(screenBtn.getAttribute("data-go-screen"));
      return;
    }

    const subjCard = e.target.closest("[data-subject-id]");
    if (subjCard) {
      openSubject(subjCard.getAttribute("data-subject-id"));
      return;
    }

    const gradeCard = e.target.closest("[data-test-id]");
    if (gradeCard) {
      backFromQuizScreen = "grades";
      startTest(gradeCard.getAttribute("data-test-id"));
    }
  });

  document.getElementById("btn-open-diag").addEventListener("click", () => goToScreen("subjects"));
  document.getElementById("nav-diag").addEventListener("click", () => goToScreen("subjects"));
  document.getElementById("nav-pricing").addEventListener("click", () => goToScreen("pricing"));
  document.getElementById("btn-open-pricing").addEventListener("click", () => goToScreen("pricing"));
  document.getElementById("nav-about").addEventListener("click", () => goToScreen("about"));
  document.getElementById("btn-open-about").addEventListener("click", () => goToScreen("about"));
  document.getElementById("brand-home").addEventListener("click", (e) => {
    e.preventDefault();
    goToScreen("landing");
  });
  document.getElementById("quiz-skip").addEventListener("click", () => handleAnswer(null));
  document.getElementById("quiz-back").addEventListener("click", () => goToScreen(backFromQuizScreen));
  document.getElementById("result-retry").addEventListener("click", () => currentTest && startTest(currentTest.id));
  document.getElementById("btn-copy-result").addEventListener("click", () => copyReport());

  // Клавиатурные шорткаты в тесте (1–4 для выбора ответа, Esc — назад)
  document.addEventListener("keydown", (e) => {
    if (currentScreen !== "quiz") return;
    const idx = Number(e.key) - 1;
    if (idx >= 0 && idx < 4 && preparedQuestions[currentIndex] && idx < preparedQuestions[currentIndex].shuffledOptions.length) {
      handleAnswer(idx);
    } else if (e.key === "Escape") {
      goToScreen(backFromQuizScreen);
    }
  });

  window.addEventListener("hashchange", () => {
    const mapped = HASH_TO_SCREEN[window.location.hash];
    if (mapped && mapped !== currentScreen) {
      goToScreen(mapped, { skipHash: true });
    }
  });

  initConfig();
  renderSubjects();
  initMathStage();

  const initialScreen = HASH_TO_SCREEN[window.location.hash];
  if (initialScreen && initialScreen !== "landing") {
    screens.landing.classList.remove("is-visible");
    screens.landing.classList.add("hidden");
    screens[initialScreen].classList.remove("hidden");
    screens[initialScreen].classList.add("is-visible");
    currentScreen = initialScreen;
  }
  updateActiveNav(currentScreen);
})();
