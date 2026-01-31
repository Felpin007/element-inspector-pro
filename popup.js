// ==========================================
// Element Inspector Pro - Popup Script
// ==========================================

class ElementInspectorPopup {
  constructor() {
    this.currentTab = null;
    this.selectedElement = null;
    this.selectedElements = [];
    this.savedRules = [];
    this.activeStyles = new Map();
    this.ruleCounter = 1;
    this.currentPromptText = '';
    this.uiState = {
      activeTab: 'prompt',
      userRequest: '',
      aiResponse: '',
      pageCssOnly: true,
      smartEditHtml: false,
      smartEditCss: false,
      autoOpenIa: true
    };
    
    this.init();
  }

  async init() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    this.currentTab = tab;

    await this.loadSavedRules();
    await this.loadSelectedElement();
    await this.loadUiState();

    this.bindEvents();
    this.renderSavedRules();
    this.updateActiveStylesList();

    console.log('Popup initialized');
  }

  async loadSelectedElement() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'GET_SELECTED_ELEMENT' }, (response) => {
        if (response && (response.selectedElement || response.selectedElements)) {
          this.selectedElement = response.selectedElement || null;
          this.selectedElements = Array.isArray(response.selectedElements)
            ? response.selectedElements
            : (this.selectedElement ? [this.selectedElement] : []);
          const displayData = this.selectedElement || this.selectedElements[0];
          if (displayData) {
            this.displayElementData(displayData);
          }
        }
        resolve();
      });
    });
  }

  bindEvents() {
    // Toggle Inspector
    document.getElementById('toggleInspector').addEventListener('click', () => {
      this.startInspector();
    });

    // Select Full Page
    document.getElementById('selectFullPage').addEventListener('click', () => {
      this.selectFullPage();
    });

    // Clear Selection
    document.getElementById('clearSelection').addEventListener('click', () => {
      this.clearSelection();
    });

    // Tabs
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        this.switchTab(e.target.dataset.tab);
        this.uiState.activeTab = e.target.dataset.tab;
        this.saveUiState();
      });
    });

    // Copy buttons
    document.getElementById('copyHtml').addEventListener('click', () => {
      this.copyToClipboard(
        document.getElementById('htmlCode').textContent, 
        'HTML copiado!'
      );
    });

    document.getElementById('copyCss').addEventListener('click', () => {
      this.copyToClipboard(
        document.getElementById('cssCode').textContent, 
        'CSS copiado!'
      );
    });

    // Prompt IA
    document.getElementById('copyPrompt').addEventListener('click', () => {
      this.updatePromptPreview();
      if (!this.currentPromptText) {
        this.showStatus('Selecione um elemento primeiro', 'error');
        return;
      }
      this.copyToClipboard(this.currentPromptText, 'Prompt copiado!');
    });

    document.getElementById('userRequest').addEventListener('input', () => {
      this.updatePromptPreview();
      this.uiState.userRequest = document.getElementById('userRequest').value;
      this.saveUiState();
    });

    document.getElementById('copyAiResponse').addEventListener('click', () => {
      const responseText = document.getElementById('aiResponse').value.trim();
      if (!responseText) {
        this.showStatus('Cole a resposta da IA antes', 'error');
        return;
      }
      this.copyToClipboard(responseText, 'Resposta copiada!');
    });

    document.getElementById('aiResponse').addEventListener('input', () => {
      this.uiState.aiResponse = document.getElementById('aiResponse').value;
      this.saveUiState();
    });

    document.getElementById('sendToEditor').addEventListener('click', () => {
      const responseText = document.getElementById('aiResponse').value.trim();
      if (!responseText) {
        this.showStatus('Cole a resposta da IA antes', 'error');
        return;
      }
      document.getElementById('cssEditor').value = responseText;
      this.switchTab('editor');
      this.showStatus('Código enviado para o Editor', 'success');
    });

    document.getElementById('applyAiCss').addEventListener('click', () => {
      this.applyAiCss(false);
    });

    document.getElementById('applyAiCssSave').addEventListener('click', () => {
      this.applyAiCss(true);
    });

    // CSS Options
    ['includeInherited', 'includeDefaults', 'groupByType'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => {
        this.uiState[id] = document.getElementById(id).checked;
        this.saveUiState();
        if (this.selectedElement) {
          this.displayCss(this.selectedElement.css);
        }
      });
    });

    // Settings - Prompt & IA
    ['pageCssOnly', 'smartEditHtml', 'smartEditCss', 'autoOpenIa'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        this.uiState[id] = el.checked;
        this.updatePromptPreview();
        this.saveUiState();
      });
    });

    // Mode selector
    document.querySelectorAll('input[name="applyMode"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.toggleModeUI(e.target.value);
      });
    });

    // Use Selected Selector
    document.getElementById('useSelectedSelector').addEventListener('click', () => {
      if (this.selectedElement) {
        document.getElementById('customSelector').value = this.selectedElement.selector;
        this.showStatus('Seletor aplicado!', 'info');
      } else {
        this.showStatus('Nenhum elemento selecionado', 'error');
      }
    });

    // Apply Styles
    document.getElementById('applyStyles').addEventListener('click', () => {
      this.applyStyles();
    });

    // Remove Styles
    document.getElementById('removeStyles').addEventListener('click', () => {
      this.removeCurrentStyle();
    });

    // Remove All Styles
    document.getElementById('removeAllStyles').addEventListener('click', () => {
      this.removeAllStyles();
    });

    // Save Rule
    document.getElementById('saveRule').addEventListener('click', () => {
      this.saveCurrentRule();
    });

    // Quick Rules
    document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.applyQuickRule(e.target.dataset.css);
      });
    });

    // Saved Rules
    document.getElementById('applyAllSaved').addEventListener('click', () => {
      this.applyAllSavedRules();
    });

    document.getElementById('clearAllSaved').addEventListener('click', () => {
      if (confirm('Excluir todas as regras salvas?')) {
        this.savedRules = [];
        this.saveSavedRules();
        this.renderSavedRules();
        this.showStatus('Regras excluídas', 'info');
      }
    });

    document.getElementById('exportRules').addEventListener('click', () => {
      this.exportRules();
    });

    document.getElementById('importRules').addEventListener('click', () => {
      document.getElementById('importFile').click();
    });

    document.getElementById('importFile').addEventListener('change', (e) => {
      this.importRules(e);
    });

    // Escutar atualizações do background
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'ELEMENT_DATA_READY') {
        this.selectedElement = message.data;
        this.selectedElements = Array.isArray(message.selectedElements)
          ? message.selectedElements
          : (message.data ? [message.data] : []);
        this.displayElementData(message.data);
      }
    });

    // Gerar nome de regra padrão
    document.getElementById('ruleName').value = `regra-${this.ruleCounter}`;
  }

  toggleModeUI(mode) {
    const inlineSection = document.getElementById('inlineSelectorSection');
    const ruleNameContainer = document.getElementById('ruleNameContainer');
    
    if (mode === 'inline') {
      inlineSection.classList.remove('hidden');
      ruleNameContainer.style.display = 'none';
    } else {
      inlineSection.classList.add('hidden');
      ruleNameContainer.style.display = 'block';
    }
  }

  // ==========================================
  // Inspector Control
  // ==========================================

  async startInspector() {
    const btn = document.getElementById('toggleInspector');
    btn.classList.add('active');
    btn.innerHTML = '<span class="icon">⏳</span><span class="text">Iniciando...</span>';

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'START_INSPECTOR',
        tabId: this.currentTab.id
      });

      if (response.success) {
        btn.innerHTML = '<span class="icon">👆</span><span class="text">Selecione um elemento</span>';
        this.showStatus('Clique em um elemento na página', 'info');
        
        setTimeout(() => {
          window.close();
        }, 500);
      } else {
        throw new Error(response.error || 'Falha ao iniciar');
      }
    } catch (error) {
      console.error('Error starting inspector:', error);
      btn.classList.remove('active');
      btn.innerHTML = '<span class="icon">🔍</span><span class="text">Ativar Seletor</span>';
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  async clearSelection() {
    this.selectedElement = null;
    this.selectedElements = [];
    
    await chrome.storage.local.remove(['selectedElement', 'selectedElements', 'lastUpdate']);
    
    document.getElementById('elementInfo').classList.add('hidden');
    document.getElementById('htmlCode').textContent = 'Selecione um elemento...';
    document.getElementById('cssCode').textContent = 'Selecione um elemento...';
    document.getElementById('promptCode').textContent = 'Selecione um elemento...';
    document.getElementById('userRequest').value = '';
    document.getElementById('aiResponse').value = '';
    this.currentPromptText = '';
    document.getElementById('customSelector').value = '';
    document.getElementById('selectionList').innerHTML = '';

    this.uiState.userRequest = '';
    this.uiState.aiResponse = '';
    this.saveUiState();

    await chrome.runtime.sendMessage({
      type: 'STOP_INSPECTOR',
      tabId: this.currentTab.id
    });

    this.showStatus('Seleção limpa', 'info');
  }

  async selectFullPage() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'GET_PAGE_DATA',
        tabId: this.currentTab.id
      });

      if (response && response.success && response.data) {
        this.selectedElement = response.data;
        this.selectedElements = [response.data];
        this.displayElementData(response.data);
        await chrome.storage.local.set({
          selectedElement: response.data,
          selectedElements: [response.data],
          lastUpdate: Date.now()
        });
        this.showStatus('Página inteira selecionada!', 'success');
      } else {
        throw new Error(response?.error || 'Falha ao obter a página');
      }
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  // ==========================================
  // Display Data
  // ==========================================

  displayElementData(data) {
    if (!data) return;

    console.log('Displaying element:', data.selector);

    const btn = document.getElementById('toggleInspector');
    btn.classList.remove('active');
    btn.innerHTML = '<span class="icon">🔍</span><span class="text">Ativar Seletor</span>';

    const info = document.getElementById('elementInfo');
    info.classList.remove('hidden');

    const elements = this.selectedElements && this.selectedElements.length > 0
      ? this.selectedElements
      : [data];
    const isMulti = elements.length > 1;
    const isPage = data.selectionType === 'page';

    document.getElementById('tagName').textContent = isMulti
      ? 'MULTI'
      : data.tagName.toUpperCase();
    document.getElementById('elementPath').textContent = isMulti
      ? `${elements.length} elementos`
      : data.path;

    document.getElementById('selectionType').textContent = isPage
      ? 'PÁGINA INTEIRA'
      : (isMulti ? 'MULTI' : 'ELEMENTO');
    document.getElementById('selectionCount').textContent = isMulti
      ? `${elements.length} itens`
      : '';
    
    const classesEl = document.getElementById('elementClasses');
    const idEl = document.getElementById('elementId');
    
    classesEl.textContent = !isMulti && data.classes
      ? `.${data.classes.split(' ').slice(0, 3).join('.')}`
      : '';
    idEl.textContent = !isMulti && data.id ? `#${data.id}` : '';

    const selectionDetails = document.getElementById('selectionDetails');
    const selectionList = document.getElementById('selectionList');
    if (isMulti) {
      selectionDetails.style.display = 'block';
      selectionList.innerHTML = elements.map((el, index) => {
        const selector = el.selector || `${el.tagName || ''}`;
        return `<div class="selection-item">${index + 1}. ${this.escapeHtml(selector)}</div>`;
      }).join('');
    } else {
      selectionDetails.style.display = 'none';
      selectionList.innerHTML = '';
    }

    document.getElementById('htmlCode').innerHTML = this.highlightHtml(data.html);
    this.displayCss(data.css);

    document.getElementById('customSelector').value = data.selector;
    this.updatePromptPreview();

    if (this.uiState.autoOpenIa) {
      this.switchTab('prompt');
      this.uiState.activeTab = 'prompt';
      this.saveUiState();
    }

    this.showStatus('Elemento carregado!', 'success');
  }

  displayCss(cssData) {
    if (!cssData || !cssData.computed) {
      document.getElementById('cssCode').textContent = 'Sem estilos disponíveis';
      return;
    }

    const includeDefaults = document.getElementById('includeDefaults').checked;
    const groupByType = document.getElementById('groupByType').checked;

    let styles = { ...cssData.computed };

    if (!includeDefaults) {
      const defaults = ['auto', 'none', 'normal', 'visible', 'static', 'start', '0px', 
                       'rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)', 'transparent', 'baseline',
                       'medium none', 'repeat', 'scroll', 'border-box', 'content-box'];
      
      Object.keys(styles).forEach(key => {
        const value = styles[key];
        if (defaults.some(d => value === d || value.startsWith('0px 0px'))) {
          delete styles[key];
        }
      });
    }

    let cssText = '';
    
    if (groupByType) {
      cssText = this.groupCssByType(styles);
    } else {
      cssText = Object.entries(styles)
        .map(([prop, value]) => `  ${prop}: ${value};`)
        .join('\n');
    }

    const selector = this.selectedElement?.selector || 'element';
    const fullCss = `${selector} {\n${cssText}\n}`;

    document.getElementById('cssCode').innerHTML = this.highlightCss(fullCss);
  }

  groupCssByType(styles) {
    const groups = {
      '📐 Layout': ['display', 'position', 'top', 'right', 'bottom', 'left', 'float', 'clear', 'z-index'],
      '📦 Box Model': ['width', 'height', 'min-', 'max-', 'margin', 'padding', 'border', 'box-sizing', 'overflow'],
      '✏️ Typography': ['font', 'color', 'text', 'line-height', 'letter-spacing', 'word', 'white-space'],
      '🎨 Visual': ['background', 'opacity', 'visibility', 'box-shadow', 'outline'],
      '💫 Effects': ['transform', 'transition', 'animation', 'filter'],
      '📊 Flexbox/Grid': ['flex', 'justify', 'align', 'gap', 'grid', 'order'],
      '📁 Other': []
    };

    const categorized = {};
    Object.keys(groups).forEach(g => categorized[g] = []);

    Object.entries(styles).forEach(([prop, value]) => {
      let found = false;
      for (const [group, prefixes] of Object.entries(groups)) {
        if (group === '📁 Other') continue;
        if (prefixes.some(prefix => prop.startsWith(prefix.replace('-', '')))) {
          categorized[group].push(`  ${prop}: ${value};`);
          found = true;
          break;
        }
      }
      if (!found) {
        categorized['📁 Other'].push(`  ${prop}: ${value};`);
      }
    });

    let result = '';
    Object.entries(categorized).forEach(([group, props]) => {
      if (props.length > 0) {
        result += `  /* ${group} */\n${props.join('\n')}\n\n`;
      }
    });

    return result.trim();
  }

  // ==========================================
  // Apply Styles
  // ==========================================

  async applyStyles() {
    const mode = document.querySelector('input[name="applyMode"]:checked').value;
    const cssInput = document.getElementById('cssEditor').value.trim();

    if (!cssInput) {
      this.showStatus('Cole o CSS no editor', 'error');
      return;
    }

    if (mode === 'stylesheet') {
      await this.applyStylesheet(cssInput);
    } else {
      await this.applyInline(cssInput);
    }
  }

  async applyStylesheet(cssText, ruleNameOverride = null) {
    const ruleName = ruleNameOverride || document.getElementById('ruleName').value.trim() || `regra-${this.ruleCounter}`;

    try {
      // Adicionar !important a todas as propriedades
      const cssWithImportant = this.addImportantToCSS(cssText);

      const response = await chrome.runtime.sendMessage({
        type: 'INJECT_CSS',
        tabId: this.currentTab.id,
        id: ruleName,
        css: cssWithImportant
      });

      if (response.success) {
        this.activeStyles.set(ruleName, cssWithImportant);
        this.updateActiveStylesList();
        if (!ruleNameOverride) {
          this.ruleCounter++;
          document.getElementById('ruleName').value = `regra-${this.ruleCounter}`;
        }
        this.showStatus(`✨ CSS "${ruleName}" injetado com sucesso!`, 'success');
      } else {
        throw new Error(response.error || 'Falha ao injetar');
      }
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  async applyInline(cssText) {
    const selector = document.getElementById('customSelector').value;

    if (!selector) {
      this.showStatus('Informe um seletor CSS', 'error');
      return;
    }

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'APPLY_STYLES',
        tabId: this.currentTab.id,
        selector: selector,
        css: cssText
      });

      if (response.success) {
        this.showStatus(`✨ Estilos aplicados a ${response.count} elemento(s)!`, 'success');
      } else {
        this.showStatus('Nenhum elemento encontrado', 'error');
      }
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  async applyAiCss(shouldSave) {
    const responseText = document.getElementById('aiResponse').value.trim();
    if (!responseText) {
      this.showStatus('Cole a resposta da IA antes', 'error');
      return;
    }

    const ruleName = `ia-${Date.now()}`;
    document.getElementById('ruleName').value = ruleName;
    document.getElementById('cssEditor').value = responseText;
    document.querySelector('input[name="applyMode"][value="stylesheet"]').checked = true;
    this.toggleModeUI('stylesheet');

    await this.applyStylesheet(responseText, ruleName);

    if (shouldSave) {
      this.saveRuleDirect(ruleName, responseText);
    }
  }

  saveRuleDirect(ruleName, cssText) {
    const rule = {
      id: Date.now(),
      name: ruleName,
      mode: 'stylesheet',
      selector: null,
      css: cssText,
      createdAt: new Date().toISOString()
    };

    this.savedRules.push(rule);
    this.saveSavedRules();
    this.renderSavedRules();
    this.showStatus('Regra salva!', 'success');
  }

  addImportantToCSS(cssText) {
    // Regex para encontrar propriedades CSS e adicionar !important
    return cssText.replace(
      /([a-z-]+)\s*:\s*([^;{}]+)(?=;|\})/gi,
      (match, prop, value) => {
        // Não adicionar se já tem !important
        if (value.includes('!important')) {
          return match;
        }
        return `${prop}: ${value.trim()} !important`;
      }
    );
  }

  async removeCurrentStyle() {
    const ruleName = document.getElementById('ruleName').value.trim();
    
    if (!ruleName) {
      this.showStatus('Informe o nome da regra', 'error');
      return;
    }

    try {
      await chrome.runtime.sendMessage({
        type: 'REMOVE_CSS',
        tabId: this.currentTab.id,
        id: ruleName
      });

      this.activeStyles.delete(ruleName);
      this.updateActiveStylesList();
      this.showStatus(`Regra "${ruleName}" removida!`, 'success');
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  async removeAllStyles() {
    try {
      await chrome.runtime.sendMessage({
        type: 'REMOVE_ALL_CSS',
        tabId: this.currentTab.id
      });

      this.activeStyles.clear();
      this.updateActiveStylesList();
      this.showStatus('Todos os CSS removidos!', 'success');
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  async removeStyleById(id) {
    try {
      await chrome.runtime.sendMessage({
        type: 'REMOVE_CSS',
        tabId: this.currentTab.id,
        id: id
      });

      this.activeStyles.delete(id);
      this.updateActiveStylesList();
      this.showStatus(`"${id}" removido!`, 'info');
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  updateActiveStylesList() {
    const container = document.getElementById('activeStylesList');
    
    if (this.activeStyles.size === 0) {
      container.innerHTML = '<p class="no-styles">Nenhum CSS injetado ainda...</p>';
      return;
    }

    container.innerHTML = Array.from(this.activeStyles.keys()).map(id => `
      <div class="active-style-item">
        <span>📜 ${id}</span>
        <button data-id="${id}">✕ Remover</button>
      </div>
    `).join('');

    container.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        this.removeStyleById(btn.dataset.id);
      });
    });
  }

  applyQuickRule(css) {
    if (!this.selectedElement) {
      this.showStatus('Selecione um elemento primeiro', 'error');
      return;
    }

    const selector = this.selectedElement.selector;
    const fullCss = `${selector} {\n  ${css}\n}`;
    
    document.getElementById('cssEditor').value = fullCss;
    
    // Aplicar como stylesheet
    document.querySelector('input[name="applyMode"][value="stylesheet"]').checked = true;
    this.toggleModeUI('stylesheet');
    
    const ruleName = `quick-${Date.now()}`;
    document.getElementById('ruleName').value = ruleName;
    
    this.applyStylesheet(fullCss);
  }

  // ==========================================
  // Saved Rules
  // ==========================================

  async loadSavedRules() {
    const result = await chrome.storage.local.get('savedRules');
    this.savedRules = result.savedRules || [];
  }

  async saveSavedRules() {
    await chrome.storage.local.set({ savedRules: this.savedRules });
  }

  saveCurrentRule() {
    const mode = document.querySelector('input[name="applyMode"]:checked').value;
    const css = document.getElementById('cssEditor').value.trim();
    const ruleName = document.getElementById('ruleName').value.trim() || `regra-${Date.now()}`;

    if (!css) {
      this.showStatus('Cole o CSS no editor', 'error');
      return;
    }

    const rule = {
      id: Date.now(),
      name: ruleName,
      mode: mode,
      selector: mode === 'inline' ? document.getElementById('customSelector').value : null,
      css: css,
      createdAt: new Date().toISOString()
    };

    this.savedRules.push(rule);
    this.saveSavedRules();
    this.renderSavedRules();
    this.showStatus('Regra salva!', 'success');
  }

  renderSavedRules() {
    const container = document.getElementById('savedRulesList');

    if (this.savedRules.length === 0) {
      container.innerHTML = '<p class="no-rules">Nenhuma regra salva ainda...</p>';
      return;
    }

    container.innerHTML = this.savedRules.map(rule => `
      <div class="saved-rule" data-id="${rule.id}">
        <div class="saved-rule-header">
          <span class="saved-rule-selector">
            ${rule.mode === 'stylesheet' ? '📜' : '🔧'} ${this.escapeHtml(rule.name)}
          </span>
          <div class="saved-rule-actions">
            <button class="edit-rule" data-id="${rule.id}">📝</button>
            <button class="apply-rule" data-id="${rule.id}">✨</button>
            <button class="delete-rule" data-id="${rule.id}">🗑️</button>
          </div>
        </div>
        <pre class="saved-rule-css">${this.escapeHtml(rule.css.substring(0, 200))}${rule.css.length > 200 ? '...' : ''}</pre>
      </div>
    `).join('');

    container.querySelectorAll('.edit-rule').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.target.dataset.id);
        this.loadRule(id);
      });
    });

    container.querySelectorAll('.apply-rule').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.target.dataset.id);
        this.applyRuleById(id);
      });
    });

    container.querySelectorAll('.delete-rule').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.target.dataset.id);
        this.deleteRule(id);
      });
    });
  }

  loadRule(id) {
    const rule = this.savedRules.find(r => r.id === id);
    if (rule) {
      document.getElementById('cssEditor').value = rule.css;
      document.getElementById('ruleName').value = rule.name;
      
      if (rule.mode === 'inline' && rule.selector) {
        document.getElementById('customSelector').value = rule.selector;
      }
      
      document.querySelector(`input[name="applyMode"][value="${rule.mode}"]`).checked = true;
      this.toggleModeUI(rule.mode);
      
      this.switchTab('editor');
      this.showStatus('Regra carregada no editor', 'info');
    }
  }

  async applyRuleById(id) {
    const rule = this.savedRules.find(r => r.id === id);
    if (!rule) return;

    try {
      if (rule.mode === 'stylesheet') {
        const cssWithImportant = this.addImportantToCSS(rule.css);
        
        await chrome.runtime.sendMessage({
          type: 'INJECT_CSS',
          tabId: this.currentTab.id,
          id: rule.name,
          css: cssWithImportant
        });

        this.activeStyles.set(rule.name, cssWithImportant);
        this.updateActiveStylesList();
        this.showStatus(`"${rule.name}" aplicado!`, 'success');
      } else {
        const response = await chrome.runtime.sendMessage({
          type: 'APPLY_STYLES',
          tabId: this.currentTab.id,
          selector: rule.selector,
          css: rule.css
        });

        if (response.success) {
          this.showStatus(`Aplicado a ${response.count} elemento(s)!`, 'success');
        }
      }
    } catch (error) {
      this.showStatus('Erro: ' + error.message, 'error');
    }
  }

  deleteRule(id) {
    this.savedRules = this.savedRules.filter(r => r.id !== id);
    this.saveSavedRules();
    this.renderSavedRules();
    this.showStatus('Regra excluída', 'info');
  }

  async applyAllSavedRules() {
    let count = 0;

    for (const rule of this.savedRules) {
      try {
        await this.applyRuleById(rule.id);
        count++;
      } catch (e) {
        console.error('Error applying rule:', e);
      }
    }

    this.showStatus(`${count} regra(s) aplicada(s)!`, 'success');
  }

  exportRules() {
    if (this.savedRules.length === 0) {
      this.showStatus('Nenhuma regra para exportar', 'error');
      return;
    }

    const data = JSON.stringify(this.savedRules, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'element-inspector-rules.json';
    a.click();

    URL.revokeObjectURL(url);
    this.showStatus('Regras exportadas!', 'success');
  }

  importRules(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        if (Array.isArray(imported)) {
          this.savedRules = [...this.savedRules, ...imported];
          this.saveSavedRules();
          this.renderSavedRules();
          this.showStatus(`${imported.length} regra(s) importada(s)!`, 'success');
        } else {
          throw new Error('Formato inválido');
        }
      } catch (err) {
        this.showStatus('Erro ao importar: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  // ==========================================
  // Utilities
  // ==========================================

  async loadUiState() {
    const result = await chrome.storage.local.get('uiState');
    if (!result.uiState) return;

    this.uiState = { ...this.uiState, ...result.uiState };

    document.getElementById('userRequest').value = this.uiState.userRequest || '';
    document.getElementById('aiResponse').value = this.uiState.aiResponse || '';

    const pageCssOnlyEl = document.getElementById('pageCssOnly');
    if (pageCssOnlyEl) {
      pageCssOnlyEl.checked = this.uiState.pageCssOnly !== false;
      this.uiState.pageCssOnly = pageCssOnlyEl.checked;
    }

    const smartEditHtmlEl = document.getElementById('smartEditHtml');
    if (smartEditHtmlEl) {
      smartEditHtmlEl.checked = !!this.uiState.smartEditHtml;
      this.uiState.smartEditHtml = smartEditHtmlEl.checked;
    }

    const smartEditCssEl = document.getElementById('smartEditCss');
    if (smartEditCssEl) {
      smartEditCssEl.checked = !!this.uiState.smartEditCss;
      this.uiState.smartEditCss = smartEditCssEl.checked;
    }

    const autoOpenIaEl = document.getElementById('autoOpenIa');
    if (autoOpenIaEl) {
      autoOpenIaEl.checked = this.uiState.autoOpenIa !== false;
      this.uiState.autoOpenIa = autoOpenIaEl.checked;
    }

    const includeInheritedEl = document.getElementById('includeInherited');
    if (includeInheritedEl) {
      includeInheritedEl.checked = this.uiState.includeInherited !== false;
      this.uiState.includeInherited = includeInheritedEl.checked;
    }

    const includeDefaultsEl = document.getElementById('includeDefaults');
    if (includeDefaultsEl) {
      includeDefaultsEl.checked = !!this.uiState.includeDefaults;
      this.uiState.includeDefaults = includeDefaultsEl.checked;
    }

    const groupByTypeEl = document.getElementById('groupByType');
    if (groupByTypeEl) {
      groupByTypeEl.checked = this.uiState.groupByType !== false;
      this.uiState.groupByType = groupByTypeEl.checked;
    }

    this.switchTab(this.uiState.activeTab || 'prompt');
    this.updatePromptPreview();
  }

  async saveUiState() {
    await chrome.storage.local.set({ uiState: this.uiState });
  }

  updatePromptPreview() {
    const promptEl = document.getElementById('promptCode');

    const elements = this.selectedElements && this.selectedElements.length > 0
      ? this.selectedElements
      : (this.selectedElement ? [this.selectedElement] : []);

    if (elements.length === 0) {
      promptEl.textContent = 'Selecione um elemento...';
      this.currentPromptText = '';
      return;
    }

    const requestInput = document.getElementById('userRequest').value.trim();
    const userRequest = requestInput || 'aqui o usuario pode digitar o que quer';

    const url = this.currentTab?.url || '';
    const isPage = elements.length === 1 && elements[0].selectionType === 'page';
    const isMulti = elements.length > 1;
    const selectionType = isPage
      ? 'PÁGINA INTEIRA'
      : (isMulti ? `MULTI (${elements.length})` : 'ELEMENTO');
    const pageCssOnly = this.uiState.pageCssOnly;
    const smartEditHtml = this.uiState.smartEditHtml;
    const smartEditCss = this.uiState.smartEditCss;

    const responseRules = isPage && pageCssOnly ? [
      'Regras de resposta:',
      '- Responda somente com CSS completo com seletores.',
      '- Não devolva HTML nem JS.',
      '- Não explique, responda somente com o código final.'
    ] : [
      'Regras de resposta:',
      '- Se a alteração for em CSS, devolva CSS completo com seletores.',
      '- Se precisar alterar HTML, devolva o HTML completo do elemento.',
      '- Se precisar de JS, inclua apenas o trecho necessário.',
      '- Não explique, responda somente com o código final.'
    ];

    const experimentalRules = [];
    if (smartEditHtml && !(isPage && pageCssOnly)) {
      experimentalRules.push(
        '',
        'Modo experimental HTML (sem HTML completo):',
        '- Você pode responder com múltiplas alterações na mesma mensagem.',
        '- Formato sugerido:',
        'HTML_EDITS:',
        '1) selector: ...',
        '   action: replace|append|prepend|remove|set-attr',
        '   html: <...>  ou  attrs: {"data-x":"y"}'
      );
    }
    if (smartEditCss) {
      experimentalRules.push(
        '',
        'Modo experimental CSS (sem CSS completo):',
        '- Você pode responder com múltiplas alterações na mesma mensagem.',
        '- Formato sugerido:',
        'CSS_EDITS:',
        '1) selector: ...',
        '   css:',
        '     property: value;'
      );
    }

    const elementsBlock = elements.map((el, index) => {
      const cssText = this.formatCssForPrompt(el.css?.computed);
      const dimensions = `${Math.round(el.dimensions?.width || 0)}x${Math.round(el.dimensions?.height || 0)}`;
      const title = isPage ? '--- Página inteira ---' : `--- Elemento ${index + 1} ---`;

      return [
        title,
        `Seletor: ${el.selector || ''}`,
        `Tag: ${el.tagName || ''}`,
        `ID: ${el.id || ''}`,
        `Classes: ${el.classes || ''}`,
        `Caminho: ${el.path || ''}`,
        `Dimensões: ${dimensions}`,
        '',
        'HTML:',
        el.html || '',
        '',
        'CSS computado (resumido):',
        cssText || '(sem estilos)'
      ].join('\n');
    }).join('\n\n');

    this.currentPromptText = [
      'Você é um assistente de desenvolvimento front-end.',
      'Use os dados do elemento selecionado e responda apenas com código.',
      'IMPORTANTE: ignore qualquer seleção anterior e use SOMENTE os dados abaixo.',
      ...responseRules,
      ...experimentalRules,
      '',
      'Dados do elemento selecionado:',
      `Tipo de seleção: ${selectionType}`,
      `URL: ${url}`,
      '',
      elementsBlock,
      '',
      `Pedido do usuário: {${userRequest}}`
    ].join('\n');

    promptEl.textContent = this.currentPromptText;
  }

  formatCssForPrompt(styles) {
    if (!styles || typeof styles !== 'object') return '';
    return Object.entries(styles)
      .map(([prop, value]) => `${prop}: ${value};`)
      .join('\n');
  }

  highlightHtml(html) {
    if (!html) return '';
    
    return html
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/(&lt;\/?)([\w-]+)/g, '$1<span class="html-tag">$2</span>')
      .replace(/([\w-]+)(=)/g, '<span class="html-attr">$1</span>$2')
      .replace(/(".*?")/g, '<span class="html-string">$1</span>');
  }

  highlightCss(css) {
    if (!css) return '';
    
    return css
      .replace(/([\w-]+)(\s*:\s*)/g, '<span class="css-prop">$1</span>$2')
      .replace(/:\s*([^;]+)(;)/g, ': <span class="css-value">$1</span>$2')
      .replace(/(\/\*.*?\*\/)/g, '<span style="color: #888;">$1</span>');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  switchTab(tabId) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    document.querySelector(`[data-tab="${tabId}"]`)?.classList.add('active');
    document.getElementById(`tab-${tabId}`)?.classList.add('active');
  }

  async copyToClipboard(text, message) {
    try {
      await navigator.clipboard.writeText(text);
      this.showStatus(message, 'success');
    } catch (err) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      this.showStatus(message, 'success');
    }
  }

  showStatus(message, type = 'info') {
    const status = document.getElementById('status');
    status.textContent = message;
    status.className = `status ${type}`;

    setTimeout(() => {
      status.classList.add('hidden');
    }, 3000);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new ElementInspectorPopup();
});
