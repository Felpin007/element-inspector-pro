// ==========================================
// Element Inspector Pro - Content Script
// ==========================================

(function() {
  if (window.__inspectorInstance) {
    console.log('Inspector already loaded');
    return;
  }

  class ElementInspector {
    constructor() {
      this.isActive = false;
      this.hoveredElement = null;
      this.overlay = null;
      this.tooltip = null;
      this.injectedStyles = new Map(); // Armazena estilos injetados
      
      this.handleMouseMove = this.handleMouseMove.bind(this);
      this.handleClick = this.handleClick.bind(this);
      this.handleKeyDown = this.handleKeyDown.bind(this);
      
      this.createUI();
      console.log('🎯 Element Inspector initialized');
    }

    createUI() {
      this.removeUI();

      this.overlay = document.createElement('div');
      this.overlay.id = 'eip-overlay';
      this.overlay.style.cssText = `
        position: fixed !important;
        pointer-events: none !important;
        z-index: 2147483646 !important;
        border: 3px solid #00d9ff !important;
        background: rgba(0, 217, 255, 0.15) !important;
        border-radius: 4px !important;
        transition: all 0.05s ease-out !important;
        display: none !important;
        box-shadow: 0 0 10px rgba(0, 217, 255, 0.5) !important;
      `;

      this.tooltip = document.createElement('div');
      this.tooltip.id = 'eip-tooltip';
      this.tooltip.style.cssText = `
        position: fixed !important;
        z-index: 2147483647 !important;
        background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%) !important;
        color: #fff !important;
        padding: 10px 14px !important;
        border-radius: 8px !important;
        font-family: 'Segoe UI', Tahoma, sans-serif !important;
        font-size: 13px !important;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4) !important;
        pointer-events: none !important;
        display: none !important;
        max-width: 400px !important;
        border: 2px solid #00d9ff !important;
      `;

      const container = document.createElement('div');
      container.id = 'eip-container';
      container.style.cssText = `
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        width: 0 !important;
        height: 0 !important;
        z-index: 2147483645 !important;
        pointer-events: none !important;
      `;
      
      container.appendChild(this.overlay);
      container.appendChild(this.tooltip);
      document.documentElement.appendChild(container);
    }

    removeUI() {
      const existing = document.getElementById('eip-container');
      if (existing) existing.remove();
    }

    start() {
      if (this.isActive) return;
      
      this.isActive = true;
      this.createUI();
      
      document.addEventListener('mousemove', this.handleMouseMove, true);
      document.addEventListener('click', this.handleClick, true);
      document.addEventListener('keydown', this.handleKeyDown, true);
      
      document.body.style.cursor = 'crosshair';
      
      console.log('🔍 Inspector started');
      this.showNotification('🎯 Modo seleção ativo! Clique em um elemento ou ESC para cancelar.');
    }

    stop() {
      if (!this.isActive) return;
      
      this.isActive = false;
      
      document.removeEventListener('mousemove', this.handleMouseMove, true);
      document.removeEventListener('click', this.handleClick, true);
      document.removeEventListener('keydown', this.handleKeyDown, true);
      
      document.body.style.cursor = '';
      this.hideOverlay();
      
      console.log('🛑 Inspector stopped');
    }

    handleMouseMove(e) {
      if (!this.isActive) return;

      const target = e.target;
      if (target.id?.startsWith('eip-') || target.closest('#eip-container')) {
        return;
      }

      if (target !== this.hoveredElement) {
        this.hoveredElement = target;
        this.updateOverlay(target);
      }
    }

    handleClick(e) {
      if (!this.isActive) return;

      const target = e.target;
      if (target.id?.startsWith('eip-') || target.closest('#eip-container')) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const isAdditive = e.shiftKey;
      const data = this.getElementData(target);
      console.log('✅ Element selected:', data.selector);

      chrome.runtime.sendMessage({
        type: 'ELEMENT_SELECTED',
        data: data,
        additive: isAdditive
      });

      this.overlay.style.borderColor = '#00ff88';
      this.overlay.style.background = 'rgba(0, 255, 136, 0.2)';
      this.overlay.style.boxShadow = '0 0 15px rgba(0, 255, 136, 0.6)';

      if (!isAdditive) {
        this.stop();
        this.showNotification('✅ Elemento selecionado! Abra a extensão para ver os dados.');
      } else {
        this.showNotification('➕ Elemento adicionado à seleção (Shift)');
      }
    }

    handleKeyDown(e) {
      if (e.key === 'Escape' && this.isActive) {
        this.stop();
        this.showNotification('❌ Seleção cancelada');
      }
    }

    updateOverlay(element) {
      if (!element || !this.overlay || !this.tooltip) return;

      const rect = element.getBoundingClientRect();
      
      this.overlay.style.display = 'block';
      this.overlay.style.top = rect.top + 'px';
      this.overlay.style.left = rect.left + 'px';
      this.overlay.style.width = rect.width + 'px';
      this.overlay.style.height = rect.height + 'px';

      const tagName = element.tagName.toLowerCase();
      const id = element.id ? `#${element.id}` : '';
      const classes = element.className && typeof element.className === 'string'
        ? '.' + element.className.trim().split(/\s+/).filter(c => c).slice(0, 3).join('.')
        : '';
      const size = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;

      this.tooltip.innerHTML = `
        <div style="color: #00d9ff; font-weight: bold; font-size: 14px;">
          ${tagName}<span style="color: #f5576c;">${id}</span><span style="color: #ffd93d;">${classes}</span>
        </div>
        <div style="color: #888; margin-top: 6px; font-size: 12px;">📐 ${size}</div>
      `;
      this.tooltip.style.display = 'block';

      let tooltipTop = rect.top - this.tooltip.offsetHeight - 10;
      let tooltipLeft = rect.left;

      if (tooltipTop < 5) tooltipTop = rect.bottom + 10;
      if (tooltipLeft + this.tooltip.offsetWidth > window.innerWidth - 5) {
        tooltipLeft = window.innerWidth - this.tooltip.offsetWidth - 5;
      }
      if (tooltipLeft < 5) tooltipLeft = 5;

      this.tooltip.style.top = Math.max(5, tooltipTop) + 'px';
      this.tooltip.style.left = tooltipLeft + 'px';
    }

    hideOverlay() {
      if (this.overlay) this.overlay.style.display = 'none';
      if (this.tooltip) this.tooltip.style.display = 'none';
    }

    getElementData(element) {
      const rect = element.getBoundingClientRect();
      
      return {
        selectionType: 'element',
        tagName: element.tagName.toLowerCase(),
        id: element.id || '',
        classes: element.className && typeof element.className === 'string'
          ? element.className.trim()
          : '',
        selector: this.getSelector(element),
        path: this.getPath(element),
        html: this.getOuterHtml(element),
        css: {
          computed: this.getComputedStyles(element)
        },
        dimensions: {
          width: rect.width,
          height: rect.height
        }
      };
    }

    getPageData() {
      const element = document.documentElement;
      const rect = element.getBoundingClientRect();

      return {
        selectionType: 'page',
        tagName: element.tagName.toLowerCase(),
        id: element.id || '',
        classes: element.className && typeof element.className === 'string'
          ? element.className.trim()
          : '',
        selector: 'html',
        path: 'html',
        html: element.outerHTML,
        css: {
          computed: this.getAllComputedStyles(element)
        },
        dimensions: {
          width: rect.width,
          height: rect.height
        }
      };
    }

    getAllComputedStyles(element) {
      const computed = window.getComputedStyle(element);
      const styles = {};

      for (let i = 0; i < computed.length; i++) {
        const prop = computed[i];
        const value = computed.getPropertyValue(prop);
        if (value) styles[prop] = value;
      }

      return styles;
    }

    getSelector(element) {
      if (element.id) {
        return `#${element.id}`;
      }

      const path = [];
      let current = element;
      let depth = 0;

      while (current && current !== document.body && depth < 4) {
        let selector = current.tagName.toLowerCase();

        if (current.id) {
          selector = `#${current.id}`;
          path.unshift(selector);
          break;
        }

        if (current.className && typeof current.className === 'string') {
          const classes = current.className.trim().split(/\s+/).filter(c => c && !c.includes(':'));
          if (classes.length > 0) {
            selector += '.' + classes.slice(0, 2).join('.');
          }
        }

        const parent = current.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter(c => c.tagName === current.tagName);
          if (siblings.length > 1) {
            const index = siblings.indexOf(current) + 1;
            selector += `:nth-of-type(${index})`;
          }
        }

        path.unshift(selector);
        current = current.parentElement;
        depth++;
      }

      return path.join(' > ');
    }

    getPath(element) {
      const path = [];
      let current = element;
      
      while (current && current !== document.body && path.length < 5) {
        let part = current.tagName.toLowerCase();
        if (current.id) part += `#${current.id}`;
        else if (current.className && typeof current.className === 'string') {
          const firstClass = current.className.trim().split(/\s+/)[0];
          if (firstClass) part += `.${firstClass}`;
        }
        path.unshift(part);
        current = current.parentElement;
      }

      if (current !== document.body) path.unshift('...');
      return path.join(' > ');
    }

    getOuterHtml(element) {
      const html = element.outerHTML;
      if (html.length > 5000) {
        const match = html.match(/^<[^>]+>/);
        if (match) {
          return match[0] + '\n  <!-- ... conteúdo extenso ... -->\n</' + element.tagName.toLowerCase() + '>';
        }
      }
      return html;
    }

    getComputedStyles(element) {
      const computed = window.getComputedStyle(element);
      const styles = {};
      
      const props = [
        'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index',
        'float', 'clear',
        'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
        'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
        'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'border', 'border-width', 'border-style', 'border-color', 'border-radius',
        'background', 'background-color', 'background-image', 'background-size', 'background-position',
        'color', 'font-family', 'font-size', 'font-weight', 'font-style',
        'line-height', 'letter-spacing', 'text-align', 'text-decoration', 'text-transform',
        'opacity', 'visibility', 'overflow', 'overflow-x', 'overflow-y',
        'box-shadow', 'text-shadow',
        'flex', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content',
        'gap', 'row-gap', 'column-gap',
        'grid', 'grid-template-columns', 'grid-template-rows',
        'transform', 'transition', 'animation',
        'cursor', 'outline', 'box-sizing'
      ];

      props.forEach(prop => {
        const value = computed.getPropertyValue(prop);
        if (value) styles[prop] = value;
      });

      return styles;
    }

    // ==========================================
    // 🆕 INJETAR CSS COMO STYLE TAG
    // ==========================================

    injectCSS(id, cssText) {
      // Remove estilo anterior com mesmo ID
      this.removeCSS(id);

      // Criar nova tag style
      const style = document.createElement('style');
      style.id = `eip-style-${id}`;
      style.setAttribute('data-eip-injected', 'true');
      style.textContent = cssText;
      
      document.head.appendChild(style);
      this.injectedStyles.set(id, style);

      console.log(`✅ CSS injetado: ${id}`);
      return true;
    }

    removeCSS(id) {
      const existing = document.getElementById(`eip-style-${id}`);
      if (existing) {
        existing.remove();
        this.injectedStyles.delete(id);
        console.log(`🗑️ CSS removido: ${id}`);
        return true;
      }
      return false;
    }

    removeAllCSS() {
      document.querySelectorAll('style[data-eip-injected]').forEach(el => el.remove());
      this.injectedStyles.clear();
      console.log('🗑️ Todos os CSS removidos');
    }

    // Aplicar estilos inline (modo antigo, para compatibilidade)
    applyInlineStyles(selector, cssText) {
      try {
        const elements = document.querySelectorAll(selector);
        if (elements.length === 0) return { success: false, count: 0 };

        const styles = this.parseCSSProperties(cssText);

        elements.forEach(el => {
          styles.forEach(({ prop, value }) => {
            el.style.setProperty(prop, value, 'important');
          });
          el.dataset.eipModified = 'true';
        });

        return { success: true, count: elements.length };
      } catch (err) {
        return { success: false, error: err.message };
      }
    }

    removeInlineStyles(selector) {
      try {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
          el.removeAttribute('style');
          delete el.dataset.eipModified;
        });
        return { success: true, count: elements.length };
      } catch (err) {
        return { success: false, error: err.message };
      }
    }

    parseCSSProperties(cssText) {
      const lines = cssText.split('\n').filter(line => {
        const trimmed = line.trim();
        return trimmed && 
               !trimmed.startsWith('/*') && 
               !trimmed.startsWith('//') &&
               !trimmed.startsWith('{') &&
               !trimmed.startsWith('}') &&
               !trimmed.includes('{') &&
               !trimmed.includes('}');
      });

      return lines.map(line => {
        const trimmed = line.trim();
        if (trimmed.includes(':')) {
          const colonIndex = trimmed.indexOf(':');
          const prop = trimmed.substring(0, colonIndex).trim();
          let value = trimmed.substring(colonIndex + 1).trim();
          value = value.replace(/;$/, '').replace(/!important/gi, '').trim();
          if (prop && value) {
            return { prop, value };
          }
        }
        return null;
      }).filter(Boolean);
    }

    showNotification(message) {
      const existing = document.getElementById('eip-notification');
      if (existing) existing.remove();

      const notification = document.createElement('div');
      notification.id = 'eip-notification';
      notification.textContent = message;
      notification.style.cssText = `
        position: fixed !important;
        top: 20px !important;
        left: 50% !important;
        transform: translateX(-50%) !important;
        background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%) !important;
        color: #fff !important;
        padding: 14px 24px !important;
        border-radius: 10px !important;
        font-family: 'Segoe UI', Tahoma, sans-serif !important;
        font-size: 14px !important;
        z-index: 2147483647 !important;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4) !important;
        border: 2px solid #00d9ff !important;
        animation: eipFadeIn 0.3s ease !important;
      `;

      const style = document.createElement('style');
      style.textContent = `
        @keyframes eipFadeIn {
          from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
      `;
      document.head.appendChild(style);
      document.body.appendChild(notification);

      setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transition = 'opacity 0.3s ease';
        setTimeout(() => notification.remove(), 300);
      }, 3000);
    }
  }

  window.__inspectorInstance = new ElementInspector();

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_PAGE_DATA') {
      try {
        if (window.__inspectorInstance && typeof window.__inspectorInstance.getPageData === 'function') {
          sendResponse({ success: true, data: window.__inspectorInstance.getPageData() });
        } else {
          sendResponse({ success: false, error: 'Inspector não disponível' });
        }
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
      return true;
    }
  });
})();
