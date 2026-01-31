// ==========================================
// Element Inspector Pro - Background Script
// ==========================================

const inspectorState = {};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received:', message.type);

  switch (message.type) {
    case 'START_INSPECTOR':
      startInspector(message.tabId).then(sendResponse);
      return true;

    case 'STOP_INSPECTOR':
      stopInspector(message.tabId).then(sendResponse);
      return true;

    case 'ELEMENT_SELECTED':
      chrome.storage.local.get(['selectedElements'], (result) => {
        const existing = Array.isArray(result.selectedElements) ? result.selectedElements : [];
        const updated = message.additive ? [...existing, message.data] : [message.data];

        chrome.storage.local.set({ 
          selectedElement: message.data,
          selectedElements: updated,
          lastUpdate: Date.now()
        });
        
        chrome.runtime.sendMessage({
          type: 'ELEMENT_DATA_READY',
          data: message.data,
          selectedElements: updated
        }).catch(() => {});
        
        sendResponse({ success: true, selectedElements: updated });
      });
      return true;

    case 'GET_SELECTED_ELEMENT':
      chrome.storage.local.get(['selectedElement', 'selectedElements', 'lastUpdate'], (result) => {
        sendResponse(result);
      });
      return true;

    case 'GET_PAGE_DATA':
      getPageDataFromTab(message.tabId).then(sendResponse);
      return true;

    // 🆕 Injetar CSS como style tag
    case 'INJECT_CSS':
      injectCSSToTab(message.tabId, message.id, message.css).then(sendResponse);
      return true;

    // 🆕 Remover CSS injetado
    case 'REMOVE_CSS':
      removeCSSFromTab(message.tabId, message.id).then(sendResponse);
      return true;

    // 🆕 Remover todos os CSS
    case 'REMOVE_ALL_CSS':
      removeAllCSSFromTab(message.tabId).then(sendResponse);
      return true;

    // Modo antigo - estilos inline
    case 'APPLY_STYLES':
      applyStylesToTab(message.tabId, message.selector, message.css).then(sendResponse);
      return true;

    case 'REMOVE_STYLES':
      removeStylesFromTab(message.tabId, message.selector).then(sendResponse);
      return true;
  }
});

async function startInspector(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    });

    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        if (window.__inspectorInstance) {
          window.__inspectorInstance.start();
        }
      }
    });

    inspectorState[tabId] = true;
    return { success: true };
  } catch (error) {
    console.error('Error starting inspector:', error);
    return { success: false, error: error.message };
  }
}

async function stopInspector(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        if (window.__inspectorInstance) {
          window.__inspectorInstance.stop();
        }
      }
    });

    inspectorState[tabId] = false;
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function getPageDataFromTab(tabId) {
  try {
    try {
      const response = await chrome.tabs.sendMessage(tabId, { type: 'GET_PAGE_DATA' });
      if (response && response.success) {
        return { success: true, data: response.data };
      }
    } catch (err) {
      // Ignore and try to inject content script below
    }

    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    });

    const responseAfterInject = await chrome.tabs.sendMessage(tabId, { type: 'GET_PAGE_DATA' });
    if (responseAfterInject && responseAfterInject.success) {
      return { success: true, data: responseAfterInject.data };
    }

    return { success: false, error: 'Não foi possível obter dados da página' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 🆕 Injetar CSS como tag <style>
async function injectCSSToTab(tabId, styleId, cssText) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: (id, css) => {
        if (window.__inspectorInstance) {
          return window.__inspectorInstance.injectCSS(id, css);
        }
        
        // Fallback se inspector não estiver carregado
        const existing = document.getElementById(`eip-style-${id}`);
        if (existing) existing.remove();

        const style = document.createElement('style');
        style.id = `eip-style-${id}`;
        style.setAttribute('data-eip-injected', 'true');
        style.textContent = css;
        document.head.appendChild(style);
        return true;
      },
      args: [styleId, cssText]
    });

    return { success: true, result: results[0]?.result };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 🆕 Remover CSS específico
async function removeCSSFromTab(tabId, styleId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: (id) => {
        if (window.__inspectorInstance) {
          return window.__inspectorInstance.removeCSS(id);
        }
        const el = document.getElementById(`eip-style-${id}`);
        if (el) el.remove();
      },
      args: [styleId]
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 🆕 Remover todos os CSS
async function removeAllCSSFromTab(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => {
        if (window.__inspectorInstance) {
          window.__inspectorInstance.removeAllCSS();
        }
        document.querySelectorAll('style[data-eip-injected]').forEach(el => el.remove());
      }
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Modo antigo - inline
async function applyStylesToTab(tabId, selector, css) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: (sel, cssText) => {
        if (window.__inspectorInstance) {
          return window.__inspectorInstance.applyInlineStyles(sel, cssText);
        }
        return { success: false, error: 'Inspector not loaded' };
      },
      args: [selector, css]
    });

    return results[0]?.result || { success: false };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function removeStylesFromTab(tabId, selector) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: (sel) => {
        if (window.__inspectorInstance) {
          return window.__inspectorInstance.removeInlineStyles(sel);
        }
        document.querySelectorAll(sel).forEach(el => el.removeAttribute('style'));
      },
      args: [selector]
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

console.log('Element Inspector Pro background loaded');
