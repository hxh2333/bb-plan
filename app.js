const $ = id => document.getElementById(id);
const KEY = 'bb-plan-v1';
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
const categories = ['科研','英语','身体','基础学习','出国准备','生活'];
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s+'T12:00:00')) && localDate(new Date(s+'T12:00:00')) === s;
let records = {}, selected = localDate(), storageFailed = false, removedTask = null;
try { const raw = localStorage.getItem(KEY); if (raw) records = validate(JSON.parse(raw)); } catch { storageFailed = true; }
function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('格式不正确');
  const result = {};
  for (const [date, day] of Object.entries(data)) {
    if (!validDate(date) || !day || !Array.isArray(day.tasks)) throw Error('日期或任务格式不正确');
    result[date] = {tasks: day.tasks.map(t => {
      if (!t || typeof t.text !== 'string' || !t.text.trim() || t.text.length > 200 || typeof t.done !== 'boolean') throw Error('任务格式不正确');
      return {id: newId(), text:t.text, done:t.done, category: categories.includes(t.category) ? t.category : '生活'};
    })};
    for (const field of ['focus','bedtime','wake','weight','energy','reflection']) {
      if (day[field] !== undefined && typeof day[field] !== 'string') throw Error('记录格式不正确');
      result[date][field] = (day[field] || '').slice(0,field === 'reflection' ? 5000 : 200);
    }
  }
  return result;
}
function day() { return records[selected] || {tasks:[]}; }
function edit() { return records[selected] ||= {tasks:[]}; }
function save() {
  try { if(storageFailed) throw Error(); localStorage.setItem(KEY,JSON.stringify(records)); $('save-status').textContent='已自动保存 · 此浏览器'; }
  catch { $('save-status').textContent='保存不可用，请导出备份'; }
  renderHistory();
}
function renderTasks() {
  const tasks = day().tasks; $('tasks').replaceChildren();
  for (const task of tasks) {
    const li=document.createElement('li'); li.className='task'+(task.done?' done':'');
    const check=document.createElement('input'); check.type='checkbox';check.checked=task.done;check.setAttribute('aria-label','完成：'+task.text);
    check.addEventListener('change',()=>{task.done=check.checked;save();renderTasks();});
    const content=document.createElement('div');content.className='task-content';
    const title=document.createElement('span');title.className='task-title';title.textContent=task.text;
    const category=document.createElement('small');category.textContent=task.category;content.append(title,category);
    const del=document.createElement('button');del.className='delete';del.textContent='×';del.setAttribute('aria-label','删除：'+task.text);
    del.onclick=()=>{ removedTask={date:selected,task,index:tasks.indexOf(task)}; edit().tasks=tasks.filter(t=>t.id!==task.id); $('undo-delete').hidden=false; save();renderTasks(); };
    li.append(check,content,del);$('tasks').append(li);
  }
  const done=tasks.filter(t=>t.done).length;
  $('empty').hidden=tasks.length>0;$('progress-number').textContent=`${done} / ${tasks.length}`;
  $('progress').style.width=tasks.length?`${done/tasks.length*100}%`:'0%';
  $('progress-label').textContent=tasks.length?(done===tasks.length?'今天的安排已完成，给自己一点肯定。':'按自己的节奏，一件一件来。'):'给今天安排一点方向';
}
function renderHistory(){
  const dates=Object.keys(records).filter(d=>records[d].tasks.length || ['focus','bedtime','wake','weight','energy','reflection'].some(k=>records[d][k])).sort().reverse();
  $('days-count').textContent=`${dates.length} 天记录`;$('history').replaceChildren();
  if(!dates.length){const p=document.createElement('p');p.className='muted';p.textContent='你的第一步，会留在这里。';$('history').append(p);}
  for(const d of dates.slice(0,14)){const b=document.createElement('button');b.className='history-link';b.textContent=d;const s=document.createElement('span');s.textContent=`${records[d].tasks.filter(t=>t.done).length} / ${records[d].tasks.length} 完成`;b.append(s);b.onclick=()=>{selected=d;render();$('date').focus();};$('history').append(b);}
}
function render(){
  $('date').value=selected;
  $('date-heading').textContent=new Date(selected+'T12:00:00').toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'});
  for(const id of ['focus','bedtime','wake','weight','energy','reflection']) $(id).value=day()[id]||'';
  renderTasks();renderHistory();
}
for(const id of ['focus','bedtime','wake','weight','energy','reflection']) $(id).addEventListener('input',()=>{if(!$(id).checkValidity())return;edit()[id]=$(id).value;save();});
$('undo-delete').onclick=()=>{if(!removedTask)return;const record=records[removedTask.date] ||= {tasks:[]};record.tasks.splice(removedTask.index,0,removedTask.task);removedTask=null;$('undo-delete').hidden=true;save();renderTasks();};
$('task-form').onsubmit=e=>{e.preventDefault();const text=$('task-text').value.trim();if(!text)return;edit().tasks.push({id:newId(),text,category:$('category').value,done:false});$('task-text').value='';save();renderTasks();$('task-text').focus();};
$('date').onchange=()=>{if(validDate($('date').value)){selected=$('date').value;render();}};
function shift(n){const d=new Date(selected+'T12:00:00');d.setDate(d.getDate()+n);selected=localDate(d);render();}
$('previous').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);$('today').onclick=()=>{selected=localDate();render();};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,records},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`bb-plan-${localDate()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onclick=()=>$('import-file').click();
$('import-file').onchange=async()=>{const file=$('import-file').files[0];if(!file)return;try{if(file.size>10*1024*1024)throw Error('文件过大');const parsed=JSON.parse(await file.text());if(parsed.version!==1)throw Error('不支持的备份版本');const incoming=validate(parsed.records);const overlap=Object.keys(incoming).some(d=>records[d]);if(!confirm(overlap?'备份中的同日期记录会替换当前记录，其他日期保留。继续导入？':'将此备份合并到当前记录？'))return;records={...records,...incoming};save();render();}catch(e){alert('导入失败：'+e.message);}finally{$('import-file').value='';}};
window.addEventListener('storage',e=>{if(e.key===KEY){try{records=e.newValue?validate(JSON.parse(e.newValue)):{};render();}catch{}}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible' && selected!==localDate())$('today').textContent='回到今天';});
if(storageFailed)$('save-status').textContent='无法读取历史记录，请导出或检查浏览器存储';
render();
