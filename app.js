// ── DOM ELEMENTS & STATE ──
let activeTab = 'dashboard';
let knowledgeBase = {
  location: '',
  pricing: '',
  shipping: '',
  returns: ''
};

let settings = {
  temp: 0.3,
  language: 'english',
  apiKey: '',
  autoEscalate: true
};

let logs = [
  { time: '10 mins ago', action: 'Initialized AI model context', decision: 'Success', status: 'yes' },
  { time: '8 mins ago', action: 'Synced Knowledge Base', decision: '4 Nodes Active', status: 'yes' },
  { time: '3 mins ago', action: 'Handled incoming customer chat', decision: 'Automated Response (1.2s)', status: 'yes' }
];

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initSettings();
  loadKnowledgeBase();
  renderLogs();
  initChat();
});

// ── TAB SYSTEM ──
function initTabs() {
  const menuItems = document.querySelectorAll('.menu-item');
  const panels = document.querySelectorAll('.tab-panel');
  const tabTitle = document.getElementById('tab-title');
  const tabSubtitle = document.getElementById('tab-subtitle');

  const tabMeta = {
    dashboard: { title: 'Operational Overview', subtitle: 'Real-time statistics of your automated customer support agent.' },
    chat: { title: 'Live Chat Agent Sandbox', subtitle: 'Test your AI agent responses by chatting with it in real-time.' },
    knowledge: { title: 'Agent Knowledge Base', subtitle: 'Supply the brain (context) of your AI Agent with business rules.' },
    settings: { title: 'Agent Configuration', subtitle: 'Control behavioral temperatures, primary languages, and integrations.' }
  };

  menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = item.getAttribute('data-tab');
      
      // Update active menu state
      menuItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      
      // Update active panel state
      panels.forEach(p => p.classList.remove('active'));
      document.getElementById(`tab-${tab}`).classList.add('active');
      
      // Update header titles
      tabTitle.innerText = tabMeta[tab].title;
      tabSubtitle.innerText = tabMeta[tab].subtitle;
      
      activeTab = tab;
      
      // If switching to chat, scroll messages to bottom
      if (tab === 'chat') {
        scrollToBottom();
      }
    });
  });
}

// ── KNOWLEDGE BASE MANAGEMENT ──
let parsedProductsMemory = [];

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

function parseProducts(pricingText) {
  if (!pricingText) return [];
  const lines = pricingText.split('\n');
  const products = [];
  const regex = /^\s*[-*•]?\s*([^:]+?)\s*:\s*(.+)$/;
  for (let line of lines) {
    line = line.trim();
    if (!line) continue;
    const match = line.match(regex);
    if (match) {
      const name = match[1].trim();
      const price = match[2].trim();
      products.push({ name, price });
    }
  }
  return products;
}

function containsWord(text, word) {
  const normalizedText = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\w\s+#-]/g, ' ')
    .replace(/\s+/g, ' ');
  const normWord = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\\\\/g, '')
    .replace(/\\/g, '');
  const paddedText = ' ' + normalizedText.trim().replace(/\s+/g, ' ') + ' ';
  const paddedWord = ' ' + normWord.trim() + ' ';
  return paddedText.includes(paddedWord);
}

function isOffTopic(query) {
  const q = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  
  // 1. Check if the query has on-topic business indicators.
  // If so, we do NOT consider it off-topic.
  const businessIndicators = [
    'sell', 'buy', 'purchase', 'shop', 'store', 'price', 'pricing', 'cost',
    'how much', 'order', 'shipping', 'delivery', 'deliver', 'refund', 'return',
    'stock', 'catalog', 'product', 'item', 'deal', 'discount', 'coupon', 'business',
    'location', 'address', 'hours', 'open', 'where',
    'have', 'support', 'offer', 'provide', 'get', 'do', 'make'
  ];
  
  const isBusinessIntent = businessIndicators.some(indicator => {
    if (indicator.includes(' ')) {
      return q.includes(indicator);
    }
    return containsWord(q, indicator);
  });
  
  if (isBusinessIntent) {
    return false;
  }
  
  // 2. Check off-topic categories
  const offTopicKeywords = [
    'coding', 'code', 'python', 'javascript', 'java', 'c\\+\\+', 'c#', 'f#', 'html', 'css',
    'programming', 'programmer', 'software', 'function', 'algorithm', 'compile', 'script',
    'politics', 'political', 'politician', 'election', 'president', 'presidential',
    'senate', 'congress', 'democrat', 'republican', 'parliament', 'prime minister',
    'gaming', 'games', 'game', 'video games', 'video game', 'xbox', 'playstation',
    'nintendo', 'elden ring', 'minecraft', 'fortnite', 'gameplay',
    'capital of', 'who won the', 'world cup', 'trivia', 'geography',
    'are you happy', 'feel lonely', 'how do you feel', 'your feelings',
    'are you real', 'do you love', 'personal questions', 'lonely', 'happy today'
  ];
  
  const hasOffTopicKeyword = offTopicKeywords.some(keyword => {
    if (keyword.includes(' ')) {
      return q.includes(keyword);
    }
    return containsWord(q, keyword);
  });
  
  return hasOffTopicKeyword;
}

function loadKnowledgeBase() {
  knowledgeBase.location = document.getElementById('kb-location').value;
  knowledgeBase.pricing = document.getElementById('kb-pricing').value;
  knowledgeBase.shipping = document.getElementById('kb-shipping').value;
  knowledgeBase.returns = document.getElementById('kb-returns').value;
  
  parsedProductsMemory = parseProducts(knowledgeBase.pricing);
}

function saveKnowledgeBase() {
  loadKnowledgeBase();
  
  // Show visual sync indicator
  const indicator = document.getElementById('sync-indicator');
  indicator.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Syncing knowledge nodes...';
  indicator.style.color = 'var(--accent-primary)';
  
  setTimeout(() => {
    indicator.innerHTML = '<i class="fa-solid fa-circle-check"></i> System synced & ready';
    indicator.style.color = 'var(--accent-success)';
    
    // Add log
    addLog('Updated business Knowledge Base', 'Synced 4 nodes', 'yes');
  }, 1000);
}

// ── SETTINGS MANAGEMENT ──
function initSettings() {
  const tempSlider = document.getElementById('agent-temp');
  const tempVal = document.getElementById('temp-val');
  
  tempSlider.addEventListener('input', () => {
    tempVal.innerText = tempSlider.value;
    settings.temp = parseFloat(tempSlider.value);
  });
}

function saveSettings() {
  settings.language = document.getElementById('agent-language').value;
  settings.apiKey = document.getElementById('api-key-input').value;
  settings.autoEscalate = document.getElementById('auto-human-escalate').checked;
  
  alert('Configurations applied successfully to AI Agent!');
  addLog('Applied behavioral settings', 'Language: ' + settings.language.toUpperCase(), 'yes');
}

// ── ACTIVITY LOGS ──
function renderLogs() {
  const container = document.getElementById('logs-container');
  container.innerHTML = '';
  
  logs.forEach(log => {
    const item = document.createElement('div');
    item.className = `log-item dec-${log.status}`;
    item.innerHTML = `
      <div>
        <span class="log-action">${escapeHTML(log.action)}</span>
        <span style="color: var(--text-secondary); margin-left: 8px;">(${escapeHTML(log.decision)})</span>
      </div>
      <span class="log-time">${escapeHTML(log.time)}</span>
    `;
    container.appendChild(item);
  });
}

// Add logs
function addLog(action, decision, status) {
  logs.unshift({
    time: 'Just now',
    action: action,
    decision: decision,
    status: status
  });
  if (logs.length > 5) logs.pop(); // Keep last 5 logs
  renderLogs();
}

// ── INTERACTIVE MOCK AI ENGINE ──
function initChat() {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    
    // Add user message
    addMessage(query, 'user');
    input.value = '';
    
    // Process response (simulated latency)
    showTypingIndicator();
    
    setTimeout(() => {
      removeTypingIndicator();
      const botResponse = generateAIResponse(query);
      addMessage(botResponse, 'bot');
      scrollToBottom();
    }, 1200);
  });
}

function addMessage(text, sender) {
  const box = document.getElementById('chat-messages-box');
  const msg = document.createElement('div');
  msg.className = `msg message-${sender}`;
  
  const icon = sender === 'bot' ? 'robot' : 'user';
  
  const escapedText = escapeHTML(text).replace(/\n/g, '<br>');
  
  msg.innerHTML = `
    <div class="msg-avatar"><i class="fa-solid fa-${icon}"></i></div>
    <div class="msg-content">
      <p>${escapedText}</p>
      <span class="msg-time">Just now</span>
    </div>
  `;
  
  box.appendChild(msg);
  scrollToBottom();
}

function showTypingIndicator() {
  const box = document.getElementById('chat-messages-box');
  const indicator = document.createElement('div');
  indicator.className = 'msg message-bot typing-indicator-msg';
  indicator.id = 'typing-indicator';
  indicator.innerHTML = `
    <div class="msg-avatar"><i class="fa-solid fa-robot"></i></div>
    <div class="msg-content" style="padding: 12px 20px;">
      <span style="color: var(--text-secondary);"><i class="fa-solid fa-ellipsis fa-bounce"></i> Agent is formulating response...</span>
    </div>
  `;
  box.appendChild(indicator);
  scrollToBottom();
}

function removeTypingIndicator() {
  const indicator = document.getElementById('typing-indicator');
  if (indicator) indicator.remove();
}

function scrollToBottom() {
  const box = document.getElementById('chat-messages-box');
  box.scrollTop = box.scrollHeight;
}

// ── RULE-BASED REGEX AI SIMULATOR ──
let consecutiveFailures = 0;

function generateAIResponse(query) {
  const q = query.toLowerCase().trim();
  
  // Make sure we have the latest textareas
  loadKnowledgeBase();

  // Pattern Matching
  const greetingKeywords = ['hi', 'hello', 'hey', 'greetings', 'morning', 'afternoon', 'sup', 'yo'];
  const locKeywords = ['location', 'locations', 'located', 'address', 'addresses', 'hours', 'open', 'where', 'find', 'hour'];
  const priceKeywords = ['price', 'prices', 'pricing', 'how much', 'cost', 'costs', 'buy', 'product', 'products', 'item', 'items', 'sell', 'stock'];
  const shipKeywords = ['shipping', 'delivery', 'deliveries', 'ship', 'ships', 'shipment', 'shipments', 'fee', 'fees', 'days', 'international', 'deliver', 'delivers'];
  const returnKeywords = ['refund', 'refunds', 'return', 'returns', 'exchange', 'exchanges', 'change', 'changes', 'policy', 'policies', 'return policy'];

  // 1. Check Off-Topic first (R2)
  if (isOffTopic(query)) {
    consecutiveFailures++;
    addLog('Processed query: Off-topic', 'fallback to default response', 'no');
    
    if (consecutiveFailures >= 2) {
      return `🤖 **I'm sorry!** I cannot help with that. Would you like me to transfer this chat to a human admin? Please leave your email and we'll contact you shortly.`;
    } else {
      return `I'm sorry, I cannot answer questions unrelated to our business. Please ask me about our products, pricing, location, shipping, or other business queries.`;
    }
  }

  let matched = false;
  let response = '';

  // Helper to normalize string for product match
  const normalizeString = (str) => {
    return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^\w\s+#-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Helper to check if string contains word/phrase
  const containsPhrase = (text, phrase) => {
    const normText = normalizeString(text);
    const normTextSpace = normText.replace(/-/g, ' ');
    const normTextEmpty = normText.replace(/-/g, '');

    const normPhrase = normalizeString(phrase);
    const normPhraseSpace = normPhrase.replace(/-/g, ' ');
    const normPhraseEmpty = normPhrase.replace(/-/g, '');

    const checkMatch = (t, p) => {
      return (' ' + t + ' ').includes(' ' + p + ' ');
    };

    return (
      checkMatch(normText, normPhrase) ||
      checkMatch(normTextSpace, normPhrase) ||
      checkMatch(normTextEmpty, normPhrase) ||
      checkMatch(normText, normPhraseSpace) ||
      checkMatch(normTextSpace, normPhraseSpace) ||
      checkMatch(normTextEmpty, normPhraseSpace) ||
      checkMatch(normText, normPhraseEmpty) ||
      checkMatch(normTextSpace, normPhraseEmpty) ||
      checkMatch(normTextEmpty, normPhraseEmpty)
    );
  };

  // 2. Check for Specific Product Price lookup (R1)
  const sortedProducts = [...parsedProductsMemory].sort((a, b) => b.name.length - a.name.length);
  
  let matchedProduct = null;
  
  // First pass: rank exact/full-name matches across all products
  for (const product of sortedProducts) {
    const normName = normalizeString(product.name);
    if (!normName) continue;
    if (containsPhrase(query, normName)) {
      matchedProduct = product;
      break;
    }
  }
  
  // Second pass: fallback to last-word or plural variations
  if (!matchedProduct) {
    for (const product of sortedProducts) {
      const normName = normalizeString(product.name);
      if (!normName) continue;
      
      const candidates = [];
      // Full name plural/singular variations
      if (normName.endsWith('s')) {
        candidates.push(normName.slice(0, -1));
      } else {
        candidates.push(normName + 's');
      }
      
      // Last word and its variations
      const words = normName.split(' ');
      if (words.length > 1) {
        const lastWord = words[words.length - 1];
        candidates.push(lastWord);
        if (lastWord.endsWith('s')) {
          candidates.push(lastWord.slice(0, -1));
        } else {
          candidates.push(lastWord + 's');
        }
      }
      
      const uniqueCandidates = Array.from(new Set(candidates)).filter(Boolean);
      const hasMatch = uniqueCandidates.some(cand => containsPhrase(query, cand));
      
      if (hasMatch) {
        matchedProduct = product;
        break;
      }
    }
  }

  // 3. Greeting match
  const isGreeting = greetingKeywords.some(kw => {
    if (kw.includes(' ')) {
      return q.includes(kw);
    }
    return containsWord(q, kw);
  });

  if (isGreeting) {
    consecutiveFailures = 0;
    response = `👋 **Hello!** How can I assist you with our business details today?\n\nYou can ask me about our **location**, **products & pricing**, **shipping policies**, or **refunds & returns**.`;
    addLog('Processed query: Greeting', 'Response sent', 'yes');
    matched = true;
  }
  // 4. Product price match
  else if (matchedProduct) {
    consecutiveFailures = 0;
    response = `🏷️ **${matchedProduct.name}**: ${matchedProduct.price}`;
    addLog('Processed query: Pricing', 'Match: 98%', 'yes');
    matched = true;
  }
  // 5. Location match
  else if (locKeywords.some(kw => containsWord(query, kw))) {
    consecutiveFailures = 0;
    response = `📍 **Location & Hours Details:**\n\n${knowledgeBase.location}`;
    addLog('Processed query: Location', 'Match: 95%', 'yes');
    matched = true;
  }
  // 6. Shipping match
  else if (shipKeywords.some(kw => containsWord(query, kw))) {
    consecutiveFailures = 0;
    response = `🚚 **Shipping & Delivery Policy:**\n\n${knowledgeBase.shipping}`;
    addLog('Processed query: Shipping', 'Match: 92%', 'yes');
    matched = true;
  }
  // 7. Returns match
  else if (returnKeywords.some(kw => containsWord(query, kw))) {
    consecutiveFailures = 0;
    response = `🔄 **Refunds & Returns Policy:**\n\n${knowledgeBase.returns}`;
    addLog('Processed query: Refunds', 'Match: 90%', 'yes');
    matched = true;
  }
  // 8. General pricing match (fallback when pricing keywords matched but no specific product)
  else if (priceKeywords.some(kw => containsWord(query, kw))) {
    consecutiveFailures = 0;
    response = `🏷️ **Products & Pricing Details:**\n\n${knowledgeBase.pricing}`;
    addLog('Processed query: Pricing', 'Match: 98%', 'yes');
    matched = true;
  }
  
  // Fallback
  if (!matched) {
    consecutiveFailures++;
    addLog('Unmatched Query escalated', 'fallback to default response', 'no');
    if (consecutiveFailures >= 2) {
      response = `🤖 **I'm sorry!** I couldn't find information in the database that matches your question. Would you like me to transfer this chat to a human admin? Please leave your email and we'll contact you shortly.`;
    } else {
      response = `🤖 **I'm sorry!** I couldn't find information in the database that matches your question. Please ask me about our products, pricing, location, shipping, or other business queries.`;
    }
  }

  return response;
}

// ── RESET DATA ──
function resetDemo() {
  if (confirm('Are you sure you want to reset the sandbox data?')) {
    document.getElementById('kb-location').value = `Our retail flagship store is located at 120 Tech Boulevard, Suite 400, San Francisco, CA. \nWe are open daily from Monday to Sunday, 9:00 AM to 9:00 PM EST.`;
    document.getElementById('kb-pricing').value = `Our core product line includes:\n- Premium Cotton Tee: $29.99 per unit\n- Slim-Fit Denim Jeans: $79.99 per unit\n- Classic Leather Sneakers: $120.00 per pair`;
    document.getElementById('kb-shipping').value = `Standard domestic shipping is $4.99 (Free on orders over $75.00). \nInternational shipping is available at a flat rate of $19.99, taking 5-7 business days.`;
    document.getElementById('kb-returns').value = `We offer a 30-day hassle-free return and exchange policy. Items must be unworn, unwashed, and in their original packaging with tags intact.`;
    
    loadKnowledgeBase();
    consecutiveFailures = 0;
    logs = [
      { time: 'Just now', action: 'Reset sandbox demo state', decision: 'Success', status: 'yes' }
    ];
    renderLogs();
    
    // Clear chat and reset welcome
    const box = document.getElementById('chat-messages-box');
    box.innerHTML = `
      <div class="msg message-bot">
        <div class="msg-avatar"><i class="fa-solid fa-robot"></i></div>
        <div class="msg-content">
          <p>Hello! I am your AI Business Representative. I've synced with your business knowledge base and I'm ready to answer customer inquiries.
          <br><br>
          💡 <em>Try asking me something like: "Where is the store located?", "How much is the Cotton Tee?", or "What is your shipping policy?".
          <br>
          (These answers are dynamically pulled from the <strong>Knowledge Base</strong> tab. You can edit the information there, save it, and chat with me again!)</em></p>
          <span class="msg-time">Just now</span>
        </div>
      </div>
    `;
    
    alert('Sandbox demo data has been reset to default values.');
  }
}
