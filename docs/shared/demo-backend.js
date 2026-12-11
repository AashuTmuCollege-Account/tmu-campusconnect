/* ═══════════════════════════════════════════════════════════════════════
   TMU CampusConnect — Client-Side Static Demo Engine (HTML/JS RAG + Google)
   Mirrors the FastAPI + ChromaDB + Ollama backend completely inside the
   browser using localStorage so the GitHub Pages demo works without a GPU.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  const STORAGE_KEY = 'tmu_campusconnect_demo_v1';

  const DEFAULT_FILTER_WORDS = [
    'fuck','shit','ass','bitch','bastard','damn','crap','dick','pussy','cock',
    'asshole','motherfucker','faggot','whore','slut','porn','sex','nude','naked',
    'rape','kill','murder','suicide','drug','weed','cocaine','heroin',
    'madarchod','bhenchod','chutiya','saala','kamine','harami','randi','gaandu',
    'bhosdike','loda','lund','chut','bhadwa','kutti','haramzada','kamina',
    'chodu','maa ki','teri maa','bhen ke','gandu','sale','bsdk','mc','bc',
    'fukra','bakwas','jhant','ullu','gadha','kutte'
  ];

  const STOPWORDS = new Set([
    'a','an','the','is','are','was','were','am','be','been','being','in','on','at','to','for',
    'of','with','by','from','as','about','into','through','during','before','after','above',
    'below','between','out','off','over','under','again','further','then','once','here',
    'there','when','where','why','how','all','any','both','each','few','more','most','other',
    'some','such','no','nor','not','only','own','same','so','than','too','very','can','will',
    'just','should','now','what','which','who','whom','this','that','these','those','do',
    'does','did','doing','have','has','had','having','i','me','my','we','our','you','your',
    'he','she','it','they','them','tell','please','give','know','want','need','get','tmu',
    'teerthanker','mahaveer','university','college','campus','batao','kya','hai','ka','ki','ke',
    'today','tomorrow','yesterday','day','time','year','new','india','make','good','best'
  ]);

  const DOMAIN_SYNONYMS = {
    fee: ['fees', 'cost', 'tuition', 'charges', 'payment', 'inr', 'lakh', 'lakhs'],
    fees: ['fee', 'cost', 'tuition', 'charges', 'payment', 'inr', 'lakh', 'lakhs'],
    admission: ['admissions', 'apply', 'eligibility', 'entrance', 'registration', 'admsion'],
    admissions: ['admission', 'apply', 'eligibility', 'entrance', 'registration'],
    course: ['courses', 'program', 'programs', 'degree', 'degrees', 'branch', 'branches'],
    courses: ['course', 'program', 'programs', 'degree', 'degrees', 'branch', 'branches'],
    hostel: ['hostels', 'accommodation', 'room', 'rooms', 'mess', 'dorm', 'stay'],
    placement: ['placements', 'package', 'job', 'jobs', 'recruiter', 'recruiters', 'salary', 'crc'],
    placements: ['placement', 'package', 'job', 'jobs', 'recruiter', 'recruiters', 'salary', 'crc'],
    scholarship: ['scholarships', 'waiver', 'concession', 'discount', 'financial', 'aid'],
    contact: ['phone', 'number', 'email', 'helpline', 'toll', 'address', 'call'],
    timing: ['timings', 'hours', 'schedule', 'open', 'close', 'time'],
    timings: ['timing', 'hours', 'schedule', 'open', 'close', 'time'],
    exam: ['exams', 'result', 'results', 'erp', 'timetable', 'date'],
    library: ['books', 'wifi', 'wi-fi', 'study']
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function buildInitialState() {
    const snap = window.TMU_DEMO_DATA || {
      knowledge_sources: [],
      chunks: [],
      users: [
        { id: 1, username: 'admin', full_name: 'System Administrator', role: 'admin', is_active: true, created_at: new Date().toISOString() },
        { id: 4, username: 'Aashu', full_name: 'Aashutosh Singh Rawat', role: 'admin', is_active: true, created_at: new Date().toISOString() }
      ],
      logs: [],
      system_config: {
        university_name: 'Teerthanker Mahaveer University (TMU)',
        max_context_chunks: '5',
        web_search_enabled: 'true',
        system_prompt: 'You are the official AI Assistant for {university_name}. You ONLY answer questions about this university using the provided context.',
        off_topic_message: 'Sure! Please tap here 👉 {google_url} to get that answer.'
      },
      custom_replies: [],
      custom_links: []
    };

    const users = deepClone(snap.users).map(u => ({
      ...u,
      is_active: u.is_active === true || u.is_active === 1,
      plain_password: (u.role === 'admin' || u.role === 'teacher') ? 'admin123' : undefined
    }));

    return {
      knowledge_sources: deepClone(snap.knowledge_sources),
      chunks: deepClone(snap.chunks),
      users,
      logs: deepClone(snap.logs),
      config: deepClone(snap.system_config),
      custom_replies: deepClone(snap.custom_replies || []),
      custom_links: deepClone(snap.custom_links || []),
      word_filter: [...DEFAULT_FILTER_WORDS],
      gemini_api_key: '',
      next_ids: {
        source: Math.max(100, ...snap.knowledge_sources.map(s => (s.id || 0) + 1)),
        user: Math.max(10, ...users.map(u => (u.id || 0) + 1)),
        log: Math.max(300, ...snap.logs.map(l => (l.id || 0) + 1)),
        chunk: Math.max(500, ...snap.chunks.map(c => (c.id || 0) + 1))
      }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.chunks) && Array.isArray(parsed.users)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('[DemoBackend] Failed to parse localStorage, resetting:', e);
    }
    const init = buildInitialState();
    saveState(init);
    return init;
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('[DemoBackend] Could not persist to localStorage:', e);
    }
  }

  function resetDemoData() {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('uni_token');
    localStorage.removeItem('uni_user');
    const fresh = buildInitialState();
    saveState(fresh);
    return fresh;
  }

  // ─── Text Cleaning & Fuzzy NLP Helpers ───────────────────────────────────

  function cleanChunkText(text) {
    if (!text) return '';
    return text
      // Convert markdown links [Label](url) -> Label (url) only if informative, else drop nav clutter
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, (_, label, url) => {
        if (/^(menu|home|admissions open|enquire now|apply now|login|virtual tour)$/i.test(label.trim())) return '';
        return `${label} (${url})`;
      })
      .replace(/^#+\s*/gm, '')
      .replace(/\*{1,2}/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const al = a.length, bl = b.length;
    if (al === 0) return bl;
    if (bl === 0) return al;
    if (Math.abs(al - bl) > 2) return 99;
    const dp = Array.from({ length: al + 1 }, (_, i) => i);
    for (let j = 1; j <= bl; j++) {
      let prev = dp[0];
      dp[0] = j;
      for (let i = 1; i <= al; i++) {
        const temp = dp[i];
        dp[i] = Math.min(
          dp[i] + 1,
          dp[i - 1] + 1,
          prev + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
        prev = temp;
      }
    }
    return dp[al];
  }

  function tokenize(str, keepStopwords = false) {
    return (str || '')
      .toLowerCase()
      .replace(/[^a-z0-9.+-]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 2 && (keepStopwords || !STOPWORDS.has(w)));
  }

  function expandQueryTokens(tokens) {
    const out = new Set(tokens);
    tokens.forEach(t => {
      if (DOMAIN_SYNONYMS[t]) {
        DOMAIN_SYNONYMS[t].forEach(s => out.add(s));
      }
      // Fuzzy match known synonym keys (handles typos like "admsion", "hostal", "fess")
      Object.keys(DOMAIN_SYNONYMS).forEach(k => {
        if (t.length >= 4 && levenshtein(t, k) <= 1) {
          out.add(k);
          DOMAIN_SYNONYMS[k].forEach(s => out.add(s));
        }
      });
    });
    return Array.from(out);
  }

  function scoreTextAgainstTokens(rawText, sourceName, queryTokens, expandedTokens) {
    const clean = cleanChunkText(rawText).toLowerCase();
    const srcLower = (sourceName || '').toLowerCase();
    const docWords = tokenize(clean, true);
    const docWordSet = new Set(docWords);

    let score = 0;
    let exactHits = 0;

    queryTokens.forEach(qt => {
      if (docWordSet.has(qt)) {
        score += 5;
        exactHits++;
      } else if (clean.includes(qt)) {
        score += 3;
        exactHits++;
      } else if (qt.length >= 5) {
        // Fuzzy typo tolerance
        for (const dw of docWords) {
          if (dw.length >= 5 && levenshtein(qt, dw) <= 1) {
            score += 3.5;
            exactHits++;
            break;
          }
        }
      }
      if (srcLower.includes(qt)) score += 6;
    });

    expandedTokens.forEach(et => {
      if (!queryTokens.includes(et)) {
        if (docWordSet.has(et)) score += 1.8;
        if (srcLower.includes(et)) score += 2.5;
      }
    });

    // Prefer clean curated sources (Fee Structure, Faqs, Placements Report, Achievements) over raw nav menus
    if (/(fee structure|faqs|placements report|achievements|latest news)/i.test(srcLower)) {
      score *= 1.15;
    }
    // Slight penalty if chunk looks mostly like menu links
    if ((rawText.match(/\[[^\]]+\]\(http/g) || []).length > 6) {
      score *= 0.65;
    }

    return { score, exactHits, cleanText: cleanChunkText(rawText) };
  }

  function extractFocusedSnippet(cleanText, queryTokens, expandedTokens) {
    // Split into logical lines / sentences
    const parts = cleanText
      .split(/(?<=[.!?])\s+|\s+-\s+|\n+/)
      .map(s => s.trim())
      .filter(s => s.length > 20);

    if (parts.length === 0) return cleanText.slice(0, 420);

    const scored = parts.map((p, idx) => {
      const pl = p.toLowerCase();
      let s = idx === 0 ? 0.5 : 0;
      queryTokens.forEach(qt => { if (pl.includes(qt)) s += 4; });
      expandedTokens.forEach(et => { if (pl.includes(et)) s += 1.5; });
      return { p, s, idx };
    });

    scored.sort((a, b) => b.s - a.s || a.idx - b.idx);
    const chosen = [];
    let totalLen = 0;
    for (const item of scored) {
      if (item.s <= 0 && chosen.length > 0) break;
      if (totalLen + item.p.length > 460 && chosen.length > 0) break;
      chosen.push(item.p);
      totalLen += item.p.length;
      if (chosen.length >= 3) break;
    }
    return chosen.join(' ').trim() || cleanText.slice(0, 420);
  }

  // ─── Curated Fast Answers for Common Chips & Frequent Queries ────────────

  const CURATED_FAQ = [
    {
      test: q => /\b(timing|timings|open|hours|office hours|university time|college time)\b/i.test(q),
      answer: () =>
        `Teerthanker Mahaveer University (TMU) general academic & administrative office hours are **9:00 AM to 5:00 PM** (Monday to Friday, with Saturday schedules varying by college).\n\n` +
        `Hostels & campus Wi-Fi operate 24/7, and the TMU Hospital offers 24-hour emergency care. Check student schedules at erp.tmu.ac.in or call 1800-270-1490.`,
      sources: ['Contact', 'Faqs', 'Hostel']
    },
    {
      test: q => /\b(contact|helpline|toll.?free|phone|call|admin office|admissions? office|email)\b/i.test(q) && !/\bfee|hostel\b/i.test(q),
      answer: () =>
        `You can reach Teerthanker Mahaveer University (TMU) through the official contact channels:\n` +
        `• Admissions Toll-Free: 1800-270-1490\n` +
        `• General Phone: 0591-247-6801\n` +
        `• Email: admissions@tmu.ac.in\n` +
        `• Official Website: https://www.tmu.ac.in/contact-us`,
      sources: ['Contact', 'Faqs']
    },
    {
      test: q => /\b(courses?|programs?|branches?|degrees?|disciplines?)\b/i.test(q) && /\b(what|available|list|offer|offered|tmu|all|study)\b/i.test(q),
      answer: () =>
        `TMU offers 150+ UG, PG & Doctoral programs across constituent colleges including:\n` +
        `• Computing & Engineering (CCSIT / FOE): BCA, MCA, B.Tech (CSE, AI, Mechanical, ECE, Civil), M.Tech\n` +
        `• Medical & Allied Health: MBBS, BDS, B.Sc Nursing, B.Pharma, Pharm.D, BPT\n` +
        `• Management, Law & Others: BBA, MBA, B.Com, BA-LLB, BBA-LLB, B.Sc Agriculture (ICAR), Fine Arts & Education.\n` +
        `Explore all programs at https://www.tmu.ac.in or call 1800-270-1490.`,
      sources: ['Homepage', 'Admissions', 'Faqs']
    }
  ];

  // ─── Live Web / Google Helper (Pure Browser HTML/JS) ─────────────────────

  async function tryWikipediaSummary(query) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&utf8=&format=json&origin=*&srsearch=${encodeURIComponent(query)}`;
      const res = await fetch(searchUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      const hit = data?.query?.search?.[0];
      if (!hit || !hit.title) return null;

      const sumCtrl = new AbortController();
      const sumTimer = setTimeout(() => sumCtrl.abort(), 2500);
      const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`;
      const sumRes = await fetch(sumUrl, { signal: sumCtrl.signal });
      clearTimeout(sumTimer);
      if (!sumRes.ok) return null;
      const sumData = await sumRes.json();
      if (sumData && sumData.extract && sumData.type !== 'disambiguation') {
        return {
          title: sumData.title,
          extract: sumData.extract.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ')
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  async function tryGeminiReply(apiKey, question, contextChunks, systemPrompt, uniName) {
    if (!apiKey) return null;
    try {
      const contextText = contextChunks.length
        ? contextChunks.map(c => `[${c.source_name}]: ${cleanChunkText(c.text).slice(0, 500)}`).join('\n---\n')
        : 'No matching local university chunk was retrieved.';
      const sys = (systemPrompt || 'You are CampusConnect, the AI assistant for {university_name}.').replace(/\{university_name\}/g, uniName);
      const prompt = contextChunks.length
        ? `${sys}\n\nUniversity Context:\n${contextText}\n\nStudent Question: ${question}\nReply concisely and helpfully (2-4 sentences).`
        : `You are CampusConnect (Google Gemini Mode). Answer this question helpfully in 2-4 concise sentences: ${question}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 220 }
          })
        }
      );
      clearTimeout(timer);
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      return text || null;
    } catch {
      return null;
    }
  }

  // ─── Core Chat Processing ────────────────────────────────────────────────

  async function handleChat(questionRaw, sessionIdIn) {
    const state = loadState();
    const question = (questionRaw || '').trim();
    const session_id = sessionIdIn || ('sess-' + Math.random().toString(36).slice(2, 10));
    const uniName = state.config?.university_name || 'Teerthanker Mahaveer University (TMU)';
    const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(question)}`;
    const tmuGoogleUrl = `https://www.google.com/search?q=${encodeURIComponent('TMU Moradabad ' + question)}`;

    function recordLog(answer, sources, wasRejected) {
      const logEntry = {
        id: state.next_ids.log++,
        session_id,
        question,
        answer,
        sources_used: (sources || []).join(', '),
        was_rejected: wasRejected ? 1 : 0,
        is_flagged: 0,
        timestamp: new Date().toISOString().replace('Z', '')
      };
      state.logs.unshift(logEntry);
      if (state.logs.length > 300) state.logs = state.logs.slice(0, 300);
      saveState(state);
    }

    if (!question) {
      return { answer: 'Please enter a question about TMU.', sources: [], session_id, rejected: false };
    }

    // 1. Word Filter check
    const qLower = question.toLowerCase();
    const blockedHit = (state.word_filter || []).find(w => {
      if (!w) return false;
      const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|\\b|\\s)${esc}(\\b|\\s|$)`, 'i').test(qLower);
    });
    if (blockedHit) {
      const ans = "I'm sorry, I cannot respond to messages containing inappropriate or restricted words. Please ask a respectful question related to Teerthanker Mahaveer University.";
      recordLog(ans, [], true);
      return { answer: ans, sources: [], session_id, rejected: true };
    }

    // 2. Greeting check
    if (/^(hi+|hello+|hey+|hlo+|namaste|good\s*(morning|afternoon|evening)|greetings?)[!.\s]*$/i.test(question)) {
      const ans = `Hello! 👋 Welcome to ${uniName}!\n\nI'm your AI assistant for TMU. Ask me about admissions, courses, fee structure, hostels, placements, scholarships, or campus contacts!`;
      recordLog(ans, [], false);
      return { answer: ans, sources: [], session_id, rejected: false };
    }

    // 3. Explicit "Search Google for ..." command
    const forceGoogleMatch = question.match(/^(?:search\s+google(?:\s+for)?|google(?:\s+search)?(?:\s+for)?|ask\s+google(?:\s+about)?)\s+(.+)$/i);
    if (forceGoogleMatch) {
      const subQ = forceGoogleMatch[1].trim();
      const subGoogleUrl = `https://www.google.com/search?q=${encodeURIComponent(subQ)}`;
      const geminiAns = await tryGeminiReply(state.gemini_api_key, subQ, [], state.config?.system_prompt, uniName);
      if (geminiAns) {
        const fullAns = `${geminiAns}\n\n🔍 More on Google: ${subGoogleUrl}`;
        recordLog(fullAns, ['Google Gemini + Search'], false);
        return { answer: fullAns, sources: ['Google Gemini + Search'], session_id, rejected: false };
      }
      const wiki = await tryWikipediaSummary(subQ);
      const ans = wiki
        ? `🌐 **Google / Web Summary (${wiki.title}):**\n${wiki.extract}\n\nTap here for full Google results 👉 ${subGoogleUrl}`
        : `Here is your direct Google Search link 👉 ${subGoogleUrl}`;
      recordLog(ans, wiki ? ['Google Web Search'] : [], false);
      return { answer: ans, sources: wiki ? ['Google Web Search'] : [], session_id, rejected: false };
    }

    // 4. Custom Replies (Location / Map — only match genuine location/address/map intent)
    const isLocationIntent = /\b(location|address|map|maps|locate|directions?|how to reach|route|gps|coordinates|pincode|kahan|kidhar|rasta|raasta|pata batao|location batao|address batao)\b/i.test(qLower)
      || /\bwhere is\s+(tmu|university|campus|college)\b/i.test(qLower);
    if (isLocationIntent) {
      for (const cr of (state.custom_replies || [])) {
        const ans = (cr.response_text || '{url}').replace('{url}', cr.url || '');
        recordLog(ans, [cr.label || 'Campus Map'], false);
        return { answer: ans, sources: [cr.label || 'Campus Map'], session_id, rejected: false };
      }
    }

    // 5. Custom Links (Toll-Free Admissions, Library & Wi-Fi)
    for (const cl of (state.custom_links || [])) {
      const kws = (cl.trigger_keywords || '').split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
      const hit = kws.some(k => new RegExp(`(^|\\b)${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\b|$)`, 'i').test(qLower));
      if (hit) {
        const ans = `${cl.response_text}\n${cl.url}`;
        recordLog(ans, [cl.label || 'Official Link'], false);
        return { answer: ans, sources: [cl.label || 'Official Link'], session_id, rejected: false };
      }
    }

    // 6. Retrieve matching chunks (Prioritize newly uploaded user chunks + real ChromaDB chunks)
    const qTokens = tokenize(question);
    const expandedTokens = expandQueryTokens(qTokens);

    const scoredChunks = (state.chunks || []).map(ch => {
      const res = scoreTextAgainstTokens(ch.text, ch.source_name, qTokens, expandedTokens);
      const boost = ch.is_custom ? 1.35 : 1.0;
      return {
        ...ch,
        score: res.score * boost,
        exactHits: res.exactHits,
        cleanText: res.cleanText
      };
    }).filter(c => {
      if (c.exactHits === 0) return false;
      const minScore = qTokens.length >= 2 ? 7.5 : 5.0;
      return c.score >= minScore;
    }).sort((a, b) => b.score - a.score);

    const maxChunks = parseInt(state.config?.max_context_chunks || '5', 10) || 5;
    const topChunks = scoredChunks.slice(0, maxChunks);

    // Check if an optional user-provided Gemini API key is active
    if (state.gemini_api_key && topChunks.length > 0) {
      const geminiAns = await tryGeminiReply(state.gemini_api_key, question, topChunks, state.config?.system_prompt, uniName);
      if (geminiAns) {
        const sources = Array.from(new Set(topChunks.slice(0, 3).map(c => c.source_name).filter(Boolean)));
        recordLog(geminiAns, sources, false);
        return { answer: geminiAns, sources, session_id, rejected: false };
      }
    }

    // 7. Check curated FAQ handlers (Admissions, Courses, Timings, Contact chips)
    for (const faq of CURATED_FAQ) {
      if (faq.test(question)) {
        // Still allow newly uploaded user custom chunks to override if higher relevance
        if (topChunks[0]?.is_custom) break;
        const ans = faq.answer(uniName);
        recordLog(ans, faq.sources, false);
        return { answer: ans, sources: faq.sources, session_id, rejected: false };
      }
    }

    // 8. Check verified historical Q&A logs for exact / near-exact real LLaMA answers
    if (qTokens.length > 0 && !(topChunks[0]?.is_custom)) {
      let bestLog = null;
      let bestOverlap = 0;
      for (const l of state.logs) {
        if (l.was_rejected || !l.question || !l.answer) continue;
        if (l.answer.includes('www.google.com/search') || l.answer.includes('trouble connecting')) continue;
        const lt = tokenize(l.question);
        if (lt.length === 0) continue;
        const overlap = qTokens.filter(t => lt.includes(t)).length;
        const ratio = overlap / Math.max(qTokens.length, lt.length);
        if (ratio >= 0.72 && ratio > bestOverlap) {
          bestOverlap = ratio;
          bestLog = l;
        }
      }
      if (bestLog) {
        const sources = (bestLog.sources_used || '').split(',').map(s => s.trim()).filter(Boolean);
        recordLog(bestLog.answer, sources, false);
        return { answer: bestLog.answer, sources, session_id, rejected: false };
      }
    }

    // 9. Format synthesized RAG answer from top retrieved TMU chunks
    if (topChunks.length > 0) {
      const primary = topChunks[0];
      const snippet1 = extractFocusedSnippet(primary.cleanText, qTokens, expandedTokens);
      let extra = '';
      if (topChunks.length > 1 && topChunks[1].source_name !== primary.source_name) {
        const s2 = extractFocusedSnippet(topChunks[1].cleanText, qTokens, expandedTokens);
        if (s2 && !snippet1.includes(s2.slice(0, 40))) {
          extra = `\n\n${s2}`;
        }
      }
      const sources = Array.from(new Set(topChunks.slice(0, 3).map(c => c.source_name).filter(Boolean)));
      const ans = `${snippet1}${extra}\n\n📞 Toll-Free: 1800-270-1490 | 🌐 www.tmu.ac.in\n🔍 Search Google for more: ${tmuGoogleUrl}`;
      recordLog(ans, sources, false);
      return { answer: ans, sources, session_id, rejected: false };
    }

    // 10. Off-Topic / Unknown Question → Google-Assisted Reply in HTML!
    const geminiFallback = await tryGeminiReply(state.gemini_api_key, question, [], state.config?.system_prompt, uniName);
    if (geminiFallback) {
      const ans = `${geminiFallback}\n\n🔍 View on Google: ${googleUrl}`;
      recordLog(ans, ['Google Gemini + Search'], false);
      return { answer: ans, sources: ['Google Gemini + Search'], session_id, rejected: false };
    }

    const webSearchOn = state.config?.web_search_enabled !== 'false';
    if (webSearchOn) {
      const wiki = await tryWikipediaSummary(question);
      if (wiki) {
        const ans =
          `I'm specialized in ${uniName}, but here is a quick Google/Web result for **${wiki.title}**:\n\n` +
          `${wiki.extract}\n\nTap here 👉 ${googleUrl} for full Google results.`;
        recordLog(ans, ['Google Web Search'], false);
        return { answer: ans, sources: ['Google Web Search'], session_id, rejected: false };
      }
    }

    const fallbackMsg = (state.config?.off_topic_message || 'Sure! Please tap here 👉 {google_url} to get that answer.')
      .replace('{google_url}', googleUrl);
    recordLog(fallbackMsg, [], true);
    return { answer: fallbackMsg, sources: [], session_id, rejected: true };
  }

  // ─── Admin Panel & Auth Simulation API ───────────────────────────────────

  window.TMUDemoBackend = {
    chat: handleChat,
    resetDemoData,

    health() {
      return { status: 'online', service: 'TMU CampusConnect Static Demo', mode: 'github-pages' };
    },

    login(username, password) {
      const state = loadState();
      const user = state.users.find(u => u.username.toLowerCase() === (username || '').trim().toLowerCase());
      if (!user || !user.is_active) {
        return { error: 'Invalid username or inactive account' };
      }
      const expected = user.plain_password || 'admin123';
      if (password !== expected) {
        return { error: 'Invalid username or password' };
      }
      const token = btoa(JSON.stringify({ id: user.id, username: user.username, role: user.role, ts: Date.now() }));
      return {
        ok: true,
        access_token: token,
        user_id: user.id,
        username: user.username,
        role: user.role
      };
    },

    verifyToken(token) {
      try {
        const payload = JSON.parse(atob(token));
        const state = loadState();
        const user = state.users.find(u => u.id === payload.id && u.is_active);
        return user ? { id: user.id, username: user.username, role: user.role } : null;
      } catch {
        return null;
      }
    },

    getLogs(limit = 200) {
      return loadState().logs.slice(0, limit);
    },

    toggleFlagLog(id) {
      const state = loadState();
      const entry = state.logs.find(l => l.id === id);
      if (!entry) return null;
      entry.is_flagged = entry.is_flagged ? 0 : 1;
      saveState(state);
      return { id: entry.id, is_flagged: Boolean(entry.is_flagged) };
    },

    deleteLog(id) {
      const state = loadState();
      state.logs = state.logs.filter(l => l.id !== id);
      saveState(state);
      return { message: 'Deleted' };
    },

    clearLogs() {
      const state = loadState();
      const count = state.logs.length;
      state.logs = [];
      saveState(state);
      return { message: `Cleared ${count} conversation logs` };
    },

    getKnowledge() {
      return loadState().knowledge_sources.filter(k => k.is_active !== 0 && k.is_active !== false);
    },

    uploadKnowledge(name, description, content, sourceType, userId) {
      const state = loadState();
      const words = (content || '').trim().split(/\s+/);
      const chunks = [];
      for (let i = 0; i < words.length; i += 200) {
        const text = words.slice(i, i + 250).join(' ');
        if (text.trim()) chunks.push(text.trim());
      }
      if (!chunks.length) return { error: 'Content cannot be empty' };

      const srcId = state.next_ids.source++;
      chunks.forEach(text => {
        state.chunks.unshift({
          id: state.next_ids.chunk++,
          source_name: name,
          source_id: String(srcId),
          text,
          is_custom: true
        });
      });

      const src = {
        id: srcId,
        name,
        description: description || 'Uploaded in Static Demo',
        source_type: sourceType || 'manual',
        chunk_count: chunks.length,
        uploaded_by: userId || 1,
        uploaded_at: new Date().toISOString().replace('Z', ''),
        is_active: 1
      };
      state.knowledge_sources.push(src);
      saveState(state);
      return src;
    },

    deleteKnowledge(id) {
      const state = loadState();
      state.knowledge_sources = state.knowledge_sources.filter(k => k.id !== id);
      state.chunks = state.chunks.filter(c => String(c.source_id) !== String(id));
      saveState(state);
      return { message: 'Knowledge deleted' };
    },

    getUsers() {
      return loadState().users;
    },

    createUser({ username, full_name, email, password, role }) {
      const state = loadState();
      if (state.users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
        return { error: 'Username already exists' };
      }
      if (role === 'admin') {
        const activeAdmins = state.users.filter(u => u.role === 'admin' && u.is_active).length;
        if (activeAdmins >= 5) return { error: 'Maximum 5 active admins allowed' };
      }
      const user = {
        id: state.next_ids.user++,
        username,
        full_name: full_name || username,
        email: email || `${username}@tmu.ac.in`,
        role: role || 'user',
        is_active: true,
        plain_password: password,
        created_at: new Date().toISOString().replace('Z', '')
      };
      state.users.push(user);
      saveState(state);
      return { ok: true, user };
    },

    resetUserPassword(id, newPassword) {
      const state = loadState();
      const u = state.users.find(x => x.id === id);
      if (!u) return { error: 'User not found' };
      u.plain_password = newPassword;
      saveState(state);
      return { ok: true };
    },

    setUserActive(id, active) {
      const state = loadState();
      const u = state.users.find(x => x.id === id);
      if (!u) return { error: 'User not found' };
      u.is_active = active;
      saveState(state);
      return { ok: true };
    },

    deleteUserPermanent(id) {
      const state = loadState();
      state.users = state.users.filter(x => x.id !== id);
      saveState(state);
      return { ok: true };
    },

    getConfig() {
      const state = loadState();
      return { ...state.config, gemini_api_key: state.gemini_api_key || '' };
    },

    updateConfig(key, value) {
      const state = loadState();
      if (key === 'gemini_api_key') {
        state.gemini_api_key = value;
      } else {
        state.config[key] = value;
      }
      saveState(state);
      return { message: `Updated ${key}` };
    },

    changeOwnPassword(userId, curPass, newPass) {
      const state = loadState();
      const u = state.users.find(x => x.id === userId);
      if (!u) return { error: 'User not found' };
      if ((u.plain_password || 'admin123') !== curPass) {
        return { error: 'Current password is incorrect' };
      }
      u.plain_password = newPass;
      saveState(state);
      return { ok: true };
    },

    getWordFilter() {
      const state = loadState();
      return { words: (state.word_filter || []).join(', ') };
    },

    updateWordFilter(wordsStr) {
      const state = loadState();
      state.word_filter = (wordsStr || '')
        .split(',')
        .map(w => w.trim().toLowerCase())
        .filter(Boolean);
      saveState(state);
      return { count: state.word_filter.length };
    }
  };
})();
