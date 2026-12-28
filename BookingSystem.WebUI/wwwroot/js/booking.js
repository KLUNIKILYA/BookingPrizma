// Прячем trial-баннер Syncfusion. Он инжектится как fixed-div прямо в <body> (без id/класса,
// z-index 999999999) и может переинжектиться после ре-рендера — поэтому вешаем MutationObserver.
(function () {
    function isTrialBanner(el) {
        return el && el.nodeType === 1 && el.parentElement === document.body &&
            getComputedStyle(el).position === 'fixed' &&
            /trial version of Syncfusion/i.test(el.textContent || '') &&
            (el.textContent || '').length < 500;
    }
    function hideBanners() {
        var kids = document.body ? document.body.children : [];
        for (var i = 0; i < kids.length; i++) {
            if (isTrialBanner(kids[i])) kids[i].style.setProperty('display', 'none', 'important');
        }
    }
    function start() {
        hideBanners();
        try {
            var mo = new MutationObserver(hideBanners);
            mo.observe(document.body, { childList: true });
        } catch (e) { }
    }
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start);
    window.bkHideTrialBanner = hideBanners;
})();

window.bkGetElementWidth = function (selector) {
    const el = document.querySelector(selector);
    return el ? Math.floor(el.getBoundingClientRect().width) : 0;
};

window.bkClipboard = window.bkClipboard || {
    copy: async function (text) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (e) { }
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return ok;
        } catch (e) { return false; }
    }
};

window.bkObserveResize = function (selector, dotNetRef) {
    const el = document.querySelector(selector);
    if (!el) return;
    if (el._bkResizeObserver) el._bkResizeObserver.disconnect();

    el._bkResizeObserver = new ResizeObserver(() => {
        const w = Math.floor(el.getBoundingClientRect().width);
        dotNetRef.invokeMethodAsync('OnContainerResized', w);
    });
    el._bkResizeObserver.observe(el);
};

// Клик по дате в шапке планировщика Syncfusion -> открыть этот день (вызов в Blazor).
window.bkSetupDateClick = function (dotNetRef) {
    window.__bkDateRef = dotNetRef;
    if (window.__bkDateClickBound) return;
    window.__bkDateClickBound = true;

    document.addEventListener('click', function (e) {
        if (!e.target.closest('.e-schedule')) return;
        var cell = e.target.closest('.e-header-cells');
        if (!cell) return;
        var ms = cell.getAttribute('data-date');
        if (!ms) {
            var inner = cell.querySelector('[data-date]');
            if (inner) ms = inner.getAttribute('data-date');
        }
        if (!ms) return;
        // Сами обрабатываем переход на день — гасим событие, иначе Syncfusion откроет popup.
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var ref = window.__bkDateRef;
        if (ref) ref.invokeMethodAsync('OpenDay', Number(ms));
    }, true);
};

// Клик по шапке зоны (колонке) -> открыть эту зону отдельно (drill-in). Вызов в Blazor.
window.bkSetupResourceClick = function (dotNetRef) {
    window.__bkResRef = dotNetRef;
    if (window.__bkResClickBound) return;
    window.__bkResClickBound = true;

    document.addEventListener('click', function (e) {
        if (!e.target.closest) return;
        var cell = e.target.closest('.e-resource-cells');
        if (!cell || !cell.closest('.e-schedule')) return;
        var giAttr = cell.getAttribute('data-group-index');
        var gi = (giAttr === null || giAttr === '') ? -1 : Number(giAttr);
        if (gi < 0 && cell.parentNode) {
            // запасной вариант: индекс ячейки среди соседних шапок-зон
            var sibs = cell.parentNode.querySelectorAll('.e-resource-cells');
            gi = Array.prototype.indexOf.call(sibs, cell);
        }
        if (gi < 0) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        var ref = window.__bkResRef;
        if (ref) ref.invokeMethodAsync('DrillZone', Number(gi));
    }, true);
};

// Включать собственное выделение только в режиме одного дня (колонки = комнаты).
window.bkSetGridSelEnabled = function (on) { window.__bkGridSelEnabled = !!on; };

window.bkSetupBookingContextMenu = function (dotnetRef) {
    const container = document.querySelector("#bkSchedulerWrap");
    if (!container) return;

    // Не добавляем обработчик повторно
    if (container._bkContextMenuHandler) {
        container.removeEventListener(
            "contextmenu",
            container._bkContextMenuHandler,
            true
        );
    }

    container._bkContextMenuHandler = async function (e) {
        const eventElement = e.target.closest(
            ".e-appointment[data-booking-id]"
        );

        if (!eventElement || !container.contains(eventElement))
            return;

        const id = Number(eventElement.getAttribute("data-booking-id"));

        if (!Number.isInteger(id) || id <= 0)
            return;

        // Отменяем стандартное меню браузера
        e.preventDefault();
        e.stopPropagation();

        try {
            await dotnetRef.invokeMethodAsync(
                "CopyBookingSummary",
                id
            );
        } catch (err) {
            console.error("Ошибка копирования брони:", err);
        }
    };

    container.addEventListener(
        "contextmenu",
        container._bkContextMenuHandler,
        true
    );
};

// Цвет дня: правый клик по заголовку дня открывает палитру. Цвета хранятся на сервере.
window.bkSetDayColors = function (map) {
    window.__bkDayColors = map || {};
    if (window.__bkDayApply) window.__bkDayApply();
};

window.bkSetupDayColors = function (selector, dotNetRef) {
    var root = document.querySelector(selector);
    if (!root || root._bkDayColors) return;
    root._bkDayColors = true;

    var COLORS = ['#ffc9c9', '#ffd8a8', '#fff3a3', '#c3f0ca', '#bfe6fb', '#d9ccff', '#ffcfe9'];
    var popup = null;

    function dayKey(ms) { return new Date(Number(ms)).toISOString().slice(0, 10); }

    function apply() {
        var m = window.__bkDayColors || {};
        root.querySelectorAll('.e-work-cells[data-date], .e-header-cells[data-date], .e-all-day-cells[data-date]')
            .forEach(function (el) {
                var c = m[dayKey(el.getAttribute('data-date'))];
                if (c) {
                    el.classList.add('bk-day-colored');
                    el.style.setProperty('--bk-day', c);
                } else if (el.classList.contains('bk-day-colored')) {
                    el.classList.remove('bk-day-colored');
                    el.style.removeProperty('--bk-day');
                }
            });
    }
    window.__bkDayApply = apply;

    function closePopup() { if (popup) { popup.remove(); popup = null; } }

    function setColor(key, color) {
        closePopup();
        dotNetRef.invokeMethodAsync('SetDayColor', key, color);
    }

    function openPopup(x, y, key) {
        closePopup();
        popup = document.createElement('div');
        popup.className = 'bk-daycolor';
        popup.style.left = Math.max(8, Math.min(x, window.innerWidth - 250)) + 'px';
        popup.style.top = Math.max(8, Math.min(y, window.innerHeight - 150)) + 'px';

        var title = document.createElement('div');
        title.className = 'bk-daycolor__title';
        title.textContent = 'Цвет дня ' + key.split('-').reverse().join('.');
        popup.appendChild(title);

        var row = document.createElement('div');
        row.className = 'bk-daycolor__row';
        COLORS.forEach(function (c) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'bk-daycolor__sw';
            b.style.background = c;
            b.onclick = function () { setColor(key, c); };
            row.appendChild(b);
        });
        var custom = document.createElement('input');
        custom.type = 'color';
        custom.className = 'bk-daycolor__custom';
        custom.title = 'Свой цвет';
        custom.onchange = function () { setColor(key, custom.value); };
        row.appendChild(custom);
        popup.appendChild(row);

        var clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'bk-daycolor__clear';
        clear.textContent = 'Убрать цвет';
        clear.onclick = function () { setColor(key, null); };
        popup.appendChild(clear);

        document.body.appendChild(popup);
    }

    root.addEventListener('contextmenu', function (e) {
        var cell = e.target.closest && e.target.closest('.e-header-cells');
        if (!cell) return;
        var ms = cell.getAttribute('data-date');
        if (!ms) {
            var inner = cell.querySelector('[data-date]');
            if (inner) ms = inner.getAttribute('data-date');
        }
        if (!ms) return;
        e.preventDefault();
        e.stopPropagation();
        openPopup(e.clientX, e.clientY, dayKey(ms));
    }, true);

    document.addEventListener('mousedown', function (e) {
        if (popup && !popup.contains(e.target)) closePopup();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePopup(); });

    var pending = false;
    new MutationObserver(function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; apply(); });
    }).observe(root, { childList: true, subtree: true });

    apply();
};


// ---------------------------------------------------------------------------
// Собственное выделение ячеек сетки: вниз по времени и влево/вправо по комнатам.
// Drag — прямоугольник, Ctrl — добавить/убрать, Shift — диапазон от якоря.
// Клик по выделенной зоне (или по пустой ячейке) — открыть окно бронирования.
// Родное выделение Syncfusion подавляем, чтобы не было авто-скролла и дёрганья.
// ---------------------------------------------------------------------------
(function () {
    var CELL = 'td.e-work-cells[data-date]';
    var overEvent = false;
    var dragging = false, moved = false, dragBase = null, dragStart = null, startSelected = false, anchor = null;

    function enabled() { return window.__bkGridSelEnabled !== false; }
    function workCells() { return Array.prototype.slice.call(document.querySelectorAll('.e-schedule ' + CELL)); }
    // при нескольких днях группировки по комнатам нет, поэтому индекс 0
    function giOf(td) { return Number(td.getAttribute('data-group-index') || 0); }
    function info(td) { return { date: Number(td.getAttribute('data-date')), gi: giOf(td) }; }
    function dayOf(ms) { return Math.floor(ms / 86400000); }
    function key(d, g) { return d + '|' + g; }
    function keyOf(td) { return key(td.getAttribute('data-date'), giOf(td)); }
    function currentKeys() {
        var s = {};
        document.querySelectorAll('.e-schedule td.bk-cell-sel').forEach(function (td) { s[keyOf(td)] = true; });
        return s;
    }
    function sameDay(set, date) {
        var s = {}, k;
        for (k in set) if (dayOf(Number(k.split('|')[0])) === dayOf(date)) s[k] = true;
        return s;
    }
    function applyKeys(set) {
        workCells().forEach(function (td) { td.classList.toggle('bk-cell-sel', !!set[keyOf(td)]); });
    }
    function rectKeys(a, b) {
        var day = dayOf(a.date), DAY = 86400000;
        var tMin = Math.min(a.date % DAY, b.date % DAY), tMax = Math.max(a.date % DAY, b.date % DAY);
        var gMin = Math.min(a.gi, b.gi), gMax = Math.max(a.gi, b.gi), set = {};
        workCells().forEach(function (c) {
            var d = Number(c.getAttribute('data-date')), g = giOf(c);
            if (dayOf(d) === day && d % DAY >= tMin && d % DAY <= tMax && g >= gMin && g <= gMax) set[key(d, g)] = true;
        });
        return set;
    }
    function union(a, b) { var s = {}, k; for (k in a) s[k] = true; for (k in b) s[k] = true; return s; }
    function toggle(set, k) { var s = union(set, {}); if (s[k]) delete s[k]; else s[k] = true; return s; }

    function cellFrom(e) {
        if (!enabled()) return null;
        if (!e.target.closest || !e.target.closest('.e-schedule')) return null;
        if (e.target.closest('.e-appointment')) return null; // запись: на редактирование
        return e.target.closest(CELL);
    }
    function stop(e) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }
    function openSelection() { var ref = window.__bkDateRef; if (ref) ref.invokeMethodAsync('OpenGridSelection'); }

    function onDown(e) {
        overEvent = !!(e.target.closest && e.target.closest('.e-appointment'));
        if (e.button != null && e.button !== 0) return;
        var td = cellFrom(e); if (!td) return;
        stop(e);
        var ci = info(td), k = key(ci.date, ci.gi);
        dragging = true; moved = false; dragStart = ci; startSelected = td.classList.contains('bk-cell-sel');

        if (e.shiftKey && anchor) {
            var base = e.ctrlKey ? sameDay(currentKeys(), anchor.date) : {};
            applyKeys(union(base, rectKeys(anchor, ci)));
            dragging = false;
            return;
        }
        if (e.ctrlKey) {
            applyKeys(toggle(sameDay(currentKeys(), ci.date), k));
            anchor = ci; dragBase = currentKeys();
            return;
        }
        anchor = ci; dragBase = {};
    }
    function onMove(e) {
        if (!dragging) return;
        var t = document.elementFromPoint(e.clientX, e.clientY);
        t = t && t.closest ? t.closest(CELL) : null;
        stop(e);
        if (!t) return;
        var ci = info(t);
        if (ci.date !== dragStart.date || ci.gi !== dragStart.gi) moved = true;
        if (!moved && !e.ctrlKey) return;
        applyKeys(union(dragBase, rectKeys(dragStart, ci)));
    }
    function onUp(e) {
        if (!dragging) return;
        dragging = false;
        stop(e);
        if (e.shiftKey || e.ctrlKey || moved) return;
        if (startSelected) {
            openSelection();
        } else if (document.querySelector('.e-schedule td.bk-cell-sel')) {
            applyKeys({}); anchor = null;
        } else {
            var s = {}; s[key(dragStart.date, dragStart.gi)] = true; applyKeys(s);
        }
    }
    function blockMouse(e) {
        if (!enabled() || overEvent) return;
        if (dragging || cellFrom(e)) stop(e);
    }

    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    ['mousedown', 'mousemove', 'mouseup', 'click', 'dblclick'].forEach(function (t) {
        document.addEventListener(t, blockMouse, true);
    });

    window.bkGetGridSelection = function () {
        var cells = document.querySelectorAll('.e-schedule td.bk-cell-sel[data-date]');
        if (!cells.length) return null;
        var dates = [], groups = {};
        cells.forEach(function (c) {
            dates.push(Number(c.getAttribute('data-date')));
            groups[giOf(c)] = true;
        });
        dates.sort(function (a, b) { return a - b; });
        var slot = 1800000;
        for (var i = 1; i < dates.length; i++) { var diff = dates[i] - dates[i - 1]; if (diff > 0) { slot = diff; break; } }
        var groupIndices = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
        return { startMs: dates[0], endMs: dates[dates.length - 1] + slot, groupIndices: groupIndices };
    };

    window.bkClearGridSelection = function () {
        document.querySelectorAll('.e-schedule td.bk-cell-sel').forEach(function (td) { td.classList.remove('bk-cell-sel'); });
        anchor = null; dragStart = null; dragBase = null; dragging = false; moved = false;
    };
})();


