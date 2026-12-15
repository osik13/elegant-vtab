import { scheduleContentFit } from './contentFit.js';
import { groups, notes, searchBar, settings } from './state.js';
import { saveGroups, saveNotes, saveSearchBar, saveSettings } from './storage.js';
import { deleteGroup } from './groupManager.js';
import { deleteNote } from './noteManager.js';
import { getWidgets, deleteWidget, saveWidgets } from './widgets.js';

let menu;
function ensureMenu() {
  if(menu) return menu;
  menu=document.createElement('div'); menu.className='object-context-menu'; menu.hidden=true; document.body.append(menu);
  menu.addEventListener('click', e=>{ const button=e.target.closest('[data-action]'); if(button) runAction(button.dataset.action); });
  document.addEventListener('click', e=>{if(!menu.contains(e.target)) closeMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
  return menu;
}
let current={el:null,type:null,id:null};
function closeMenu(){if(menu)menu.hidden=true;}
function item(action,label,icon=''){const b=document.createElement('button');b.dataset.action=action;b.textContent=(icon?icon+'  ':'')+label;return b;}
function showMenu(event,el){
  if (!el) { current={el:document.getElementById('workspace'),type:'workspace',id:null}; const m=ensureMenu(); m.replaceChildren(item('restore','Показать скрытые объекты','◉')); m.hidden=false; m.style.left=Math.max(8,Math.min(event.clientX,innerWidth-220))+'px'; m.style.top=Math.max(8,Math.min(event.clientY,innerHeight-80))+'px'; return; }
  const type=el.dataset.objectType || (el.classList.contains('group')?'group':el.classList.contains('note')?'note':el.classList.contains('search-bar-widget')?'search':'');
  if(!type)return;
  const id=type==='widget'?el.dataset.widgetId:type==='group'?Number(el.dataset.groupId):type==='note'?Number(el.dataset.noteId):'search';
  current={el,type,id}; const m=ensureMenu();m.replaceChildren();
  m.append(item('style','Изменить внешний вид','◐'));
  if(type==='group') m.append(item('blur','Настроить размытие группы','◌'));
  if(type!=='search') m.append(item('lock',el.classList.contains('is-locked')?'Разблокировать перемещение':'Заблокировать перемещение','⌑'));
  m.append(item('hide','Скрыть','◌'),item('front','Переместить на передний план','▣'),item('delete','Удалить','×'));
  m.hidden=false;const x=Math.min(event.clientX,innerWidth-220),y=Math.min(event.clientY,innerHeight-250);m.style.left=Math.max(8,x)+'px';m.style.top=Math.max(8,y)+'px';
}
function runAction(action){const {el,type,id}=current; if(!el)return; if(action==='restore'){groups.forEach(x=>x.hidden=false);notes.forEach(x=>x.hidden=false);getWidgets().forEach(x=>x.hidden=false);settings.showSearchBar=true;document.querySelectorAll('.group,.note,.widget,.search-bar-widget').forEach(x=>x.hidden=false);saveGroups();saveNotes();saveWidgets();saveSettings();window.dispatchEvent(new Event('elegant-refresh'));closeMenu();return;} const object=type==='group'?groups.find(x=>x.id===id):type==='note'?notes.find(x=>x.id===id):type==='widget'?getWidgets().find(x=>x.id===id):type==='search'?searchBar:null;
  if(action==='style'){const color=prompt('Цвет акцента (например #8b9bb4). Оставьте пустым для сброса:',object?.color||'');if(color===null)return;if(color&&!/^#[0-9a-f]{6}$/i.test(color)){alert('Введите цвет в формате #RRGGBB');return;}if(object){object.color=color;el.style.setProperty('--widget-accent',color);if(type==='widget')saveWidgets();else if(type==='group')saveGroups();else if(type==='note')saveNotes();else if(type==='search')saveSearchBar();}else{el.style.setProperty('--widget-accent',color);}}

  if(action==='blur' && type==='group' && object){
    const value=prompt('Сила размытия фона группы в px (0–32):', String(object.blur ?? 16));
    if(value===null)return;
    const blur=Math.max(0,Math.min(32,Number(value)));
    if(!Number.isFinite(blur)){alert('Введите число от 0 до 32');return;}
    object.blur=blur; el.style.setProperty('--group-blur',blur+'px'); saveGroups();
  }
  if(action==='lock'){if(object)object.locked=!object.locked;el.classList.toggle('is-locked',!!object?.locked);el.dataset.locked=String(!!object?.locked);if(type==='widget')saveWidgets();else if(type==='group')saveGroups();else if(type==='note')saveNotes();}
  if(action==='hide'){if(object)object.hidden=true;el.hidden=true;if(type==='widget')saveWidgets();else if(type==='group')saveGroups();else if(type==='note')saveNotes();else if(type==='search'){settings.showSearchBar=false;saveSettings();}}
  if(action==='front'){el.style.zIndex=String(Date.now());el.parentElement.append(el);}
  if(action==='delete'){if(type==='group')deleteGroup(id);else if(type==='note')deleteNote(id);else if(type==='widget')deleteWidget(id);else if(type==='search'){el.hidden=true;settings.showSearchBar=false;saveSettings();}}
  if (action === 'hide' || action === 'delete') scheduleContentFit();
  closeMenu();
}
export function initContextMenu(){
  document.addEventListener('contextmenu',e=>{
    const group=e.target.closest('.group');
    if(group) {
      if(!e.target.closest('.group-header')) return;
      e.preventDefault(); showMenu(e,group); return;
    }
    const el=e.target.closest('.note,.search-bar-widget,.widget');
    if(el){e.preventDefault();showMenu(e,el);return;}
    e.preventDefault(); showMenu(e,null);
  });
  window.addEventListener('elegant-refresh',()=>window.location.reload());
}
