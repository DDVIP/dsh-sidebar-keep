/**
 * dsh-sidebar-keep：在设置里挑要收进「更多」的面板，之后每次加载自动取消固定。
 *
 * 默认什么都没设（没预设任何插件），所以装上去不会动别人的侧边栏。
 * 设置页的面板名单来自 DSH 的面板注册表（sidebar.panellist），
 * 所以隐藏进「更多」的面板也会列出来，能随时固定回去。
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-keep',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;

    const FIXED_PANEL_ID = 'plugins';
    const PREFIX_ZH = '从侧边栏取消固定';
    const PREFIX_EN = 'Unpin ';
    const SUFFIX_EN = ' from sidebar';
    const STATE_KEY = 'dsh-sidebar-keep:state';

    const ZH = (() => {
      try {
        return (navigator.language || '').toLowerCase().startsWith('zh');
      } catch (error) {
        return false;
      }
    })();
    const text = (zh, en) => (ZH ? zh : en);

    function readState() {
      try {
        const raw = window.localStorage.getItem(STATE_KEY);
        if (raw) {
          const value = JSON.parse(raw);
          if (value && typeof value === 'object') {
            return {
              unpin: Array.isArray(value.unpin) ? value.unpin.filter((x) => typeof x === 'string') : [],
              known: Array.isArray(value.known) ? value.known.filter((x) => typeof x === 'string') : []
            };
          }
        }
      } catch (error) {}
      return { unpin: [], known: [] };
    }

    function writeState(state) {
      try {
        window.localStorage.setItem(STATE_KEY, JSON.stringify({ unpin: state.unpin, known: state.known || [] }));
      } catch (error) {}
    }

    /** 全量面板（含已收进「更多」的），来自 DSH 注册表，不依赖当前 DOM 里有什么。 */
    function loadPanels(slots) {
      const list = [];
      try {
        const entries = slots && typeof slots.entriesOfSlot === 'function'
          ? slots.entriesOfSlot('sidebar.panellist')
          : [];
        for (const entry of entries || []) {
          const options = entry && entry.options ? entry.options : entry;
          if (!options || !options.id) continue;
          const id = String(options.id);
          if (id === FIXED_PANEL_ID) continue;
          const raw = options.label;
          const label = String(typeof raw === 'function' ? raw() : raw) || id;
          list.push({ id, label });
        }
      } catch (error) {}
      return list;
    }

    /** 老版本存的是面板名字（label），迁移成 id；认不出来的丢掉。 */
    function migrateUnpin(stateUnpin, panels) {
      const ids = new Set(panels.map((panel) => panel.id));
      const byLabel = new Map(panels.map((panel) => [panel.label, panel.id]));
      const out = new Set();
      for (const entry of stateUnpin) {
        if (ids.has(entry)) out.add(entry);
        else if (byLabel.has(entry)) out.add(byLabel.get(entry));
      }
      return out;
    }

    function panelName(button) {
      const aria = button.getAttribute('aria-label') || '';
      if (aria.startsWith(PREFIX_ZH)) return aria.slice(PREFIX_ZH.length).trim();
      if (aria.startsWith(PREFIX_EN) && aria.endsWith(SUFFIX_EN)) {
        return aria.slice(PREFIX_EN.length, -SUFFIX_EN.length).trim();
      }
      return null;
    }

    function sweepNow(panels) {
      if (typeof document === 'undefined' || !document.body) return;
      const unpin = migrateUnpin(readState().unpin, panels);
      if (!unpin.size) return;
      const byId = new Map(panels.map((panel) => [panel.id, panel.label]));
      const wanted = new Set();
      for (const id of unpin) {
        const label = byId.get(id);
        if (label) wanted.add(label);
      }
      if (!wanted.size) return;
      const seen = new Set();
      for (const button of document.querySelectorAll('button[aria-label]')) {
        const name = panelName(button);
        if (!name || !wanted.has(name) || seen.has(name)) continue;
        seen.add(name);
        button.click();
      }
    }

    function SettingsPanel({ slots }) {
      const [panels, setPanels] = useState(() => loadPanels(slots));
      const [unpin, setUnpin] = useState(() => migrateUnpin(readState().unpin, loadPanels(slots)));
      const [saved, setSaved] = useState('');
      const [showAll, setShowAll] = useState(false);

      useEffect(() => {
        const refresh = () => {
          const next = loadPanels(slots);
          setPanels(next);
          setUnpin(migrateUnpin(readState().unpin, next));
        };
        refresh();
        if (slots && typeof slots.subscribe === 'function') {
          try {
            return slots.subscribe('sidebar.panellist', refresh);
          } catch (error) {}
        }
      }, [slots]);

      const toggle = useCallback((id, keep) => {
        setUnpin((previous) => {
          const next = new Set(previous);
          if (keep) next.delete(id);
          else next.add(id);
          return next;
        });
        setSaved('');
      }, []);

      const save = useCallback(() => {
        const fresh = loadPanels(slots);
        const current = migrateUnpin(readState().unpin, fresh);
        const next = new Set(current);
        for (const panel of fresh) {
          if (unpin.has(panel.id)) next.add(panel.id);
          else next.delete(panel.id);
        }
        writeState({ unpin: Array.from(next), known: [] });
        sweepNow(fresh);
        setSaved(text('已保存，立即生效', 'Saved'));
      }, [unpin, slots]);

      const kept = panels.filter((panel) => !unpin.has(panel.id));
      const hidden = panels.filter((panel) => unpin.has(panel.id));
      const HIDDEN_LIMIT = 8;
      const shownHidden = showAll || hidden.length <= HIDDEN_LIMIT ? hidden : hidden.slice(0, HIDDEN_LIMIT);

      const rowStyle = {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 12px', border: '1px solid rgba(127,127,127,.25)', borderRadius: 8,
        marginBottom: 8
      };
      const checkboxStyle = { width: 16, height: 16, accentColor: 'var(--dsh-accent, #5b9cf5)' };
      const row = (panel) => h('label', { key: panel.id, style: rowStyle },
        h('span', { style: { fontSize: 13 } }, panel.label),
        h('span', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 } },
          h('span', { style: { opacity: 0.7 } }, text('留在侧边栏', 'Keep in sidebar')),
          h('input', {
            type: 'checkbox',
            style: checkboxStyle,
            checked: !unpin.has(panel.id),
            onChange: (event) => toggle(panel.id, event.target.checked)
          })
        )
      );
      const linkButtonStyle = {
        padding: '6px 12px', borderRadius: 6, border: '1px solid rgba(127,127,127,.35)',
        background: 'transparent', color: 'inherit', fontSize: 13, cursor: 'pointer'
      };

      return h('div', { style: { padding: '4px 2px', maxWidth: 640 } },
        h('h2', { style: { margin: '0 0 6px', fontSize: 18, fontWeight: 600 } },
          text('侧边栏保留', 'Sidebar keep')),
        h('p', { style: { margin: '0 0 14px', opacity: 0.7, fontSize: 13, lineHeight: 1.6 } },
          text(
            '勾选「留在侧边栏」的面板会固定在侧边栏，其余收进「更多」。这里列出全部面板，收进「更多」的也在，随时能固定回来。保存后立刻生效，并在每次页面加载时自动应用。',
            'Checked panels stay pinned in the sidebar; the rest move into More. All panels are listed here, including the ones in More, so you can bring them back. Changes apply immediately and on every page load.'
          )),
        panels.length === 0
          ? h('p', { style: { opacity: 0.7, fontSize: 13 } },
              text('还没发现侧边栏面板。', 'No sidebar panels found.'))
          : h('div', null,
              kept.map(row),
              hidden.length
                ? h('div', { style: { marginTop: 14, marginBottom: 8, fontSize: 12, opacity: 0.6 } },
                    text('已收进「更多」（' + hidden.length + '）', 'In More (' + hidden.length + ')'))
                : null,
              shownHidden.map(row),
              hidden.length > HIDDEN_LIMIT
                ? h('button', {
                    type: 'button',
                    onClick: () => setShowAll((value) => !value),
                    style: { ...linkButtonStyle, marginBottom: 8 }
                  }, showAll
                    ? text('收起', 'Collapse')
                    : text('显示全部（' + hidden.length + ' 个）', 'Show all (' + hidden.length + ')'))
                : null
            ),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 } },
          h('button', {
            type: 'button',
            onClick: save,
            style: linkButtonStyle
          }, text('保存', 'Save')),
          saved ? h('span', { style: { fontSize: 12, opacity: 0.7 } }, saved) : null
        )
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const slots = (typeof ctx.get === 'function' ? ctx.get('slots') : undefined) || ctx.slots;
        if (!slots) return;

        // 1) 页面加载时自动把该收的面板收进「更多」
        ctx.effect(() => {
          let timer = null;
          const run = () => {
            sweepNow(loadPanels(slots));
          };
          const schedule = () => {
            if (timer) return;
            timer = window.setTimeout(() => {
              timer = null;
              run();
            }, 80);
          };
          const observer = new MutationObserver(schedule);
          if (document.body) observer.observe(document.body, { childList: true, subtree: true });
          run();
          return () => {
            observer.disconnect();
            if (timer) window.clearTimeout(timer);
          };
        }, 'dsh-sidebar-keep: sweep');

        // 2) 设置页入口（设置左侧导航 + 插件页里都会出现）
        slots.inject('settings.section', () =>
          slots.register(
            {
              name: 'settings.section',
              id: 'sidebar-keep',
              order: 40,
              label: text('侧边栏保留', 'Sidebar keep')
            },
            () => h(SettingsPanel, { slots })
          )
        );
      }
    };
  }
});
