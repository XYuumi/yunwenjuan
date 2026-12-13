'use strict'
// Only interface labels are localized. Names and published titles are escaped and marked as authored.
;(()=>{
 const rows={
  '版本历史':['Version history','バージョン履歴','버전 기록','Historique des versions','Historial de versiones'],
  '最近编辑':['Last editor','最終編集者','최근 편집자','Dernière modification','Última edición'],
  '团队草稿':['Team draft','チームの下書き','팀 초안','Brouillon partagé','Borrador compartido'],
  '仅发布问卷内容，收集设置由所有者管理。':['Only survey content will be published. The owner controls collection settings.','設問内容だけを公開します。受付設定は所有者が管理します。','설문 내용만 게시합니다. 수집 설정은 소유자가 관리합니다.','Seul le contenu sera publié. Le propriétaire gère la collecte.','Solo se publicará el contenido. El propietario gestiona la recopilación.'],
  '可编辑，发布须另行授权':['You can edit. Publishing requires permission.','編集できます。公開には権限が必要です。','편집할 수 있습니다. 게시하려면 권한이 필요합니다.','Vous pouvez modifier. La publication requiert une autorisation.','Puedes editar. Publicar requiere autorización.'],
  '当前发布版':['Live version','公開中','게시 중','En ligne','Publicada'],
  '早期版本':['Earlier version','以前の版','이전 버전','Version antérieure','Versión anterior'],
  '保留最近 20 个发布版本。恢复后需手动发布。':['The last 20 releases are kept. Publish restored drafts manually.','直近20件を保存します。復元した下書きは手動で公開してください。','최근 게시 버전 20개를 보관합니다. 복원한 초안은 직접 게시하세요.','Les 20 dernières versions sont conservées. Publiez manuellement le brouillon restauré.','Se conservan las últimas 20 versiones. Publica manualmente el borrador restaurado.'],
  '恢复为草稿':['Restore as draft','下書きに復元','초안으로 복원','Restaurer en brouillon','Restaurar como borrador'],
  '另存为新草稿':['Save as a new draft','新しい下書きに保存','새 초안으로 저장','Créer un brouillon','Crear otro borrador'],
  '确认恢复':['Confirm restore','復元を確認','복원 확인','Confirmer la restauration','Confirmar restauración'],
  '将替换当前云端草稿，所有协作者将看到恢复的内容。':['This replaces the shared draft for all collaborators.','全員の共有下書きが置き換わります。','모든 협업자의 공유 초안이 교체됩니다.','Le brouillon partagé sera remplacé pour toute l’équipe.','Se sustituirá el borrador compartido de todo el equipo.'],
  '已有答卷，仅能恢复为独立草稿。':['Responses exist. Restore as a separate draft only.','回答があるため、別の下書きに復元できます。','이미 응답이 있어 별도 초안으로만 복원할 수 있습니다.','Des réponses existent. Seul un nouveau brouillon peut être créé.','Ya hay respuestas. Solo puedes crear un borrador independiente.'],
  '将生成个人草稿，不改变线上问卷及已收集的答卷。':['Creates a personal draft. The live survey and responses stay unchanged.','個人の下書きを作成します。公開中の調査と回答は変更されません。','공개 설문과 응답을 변경하지 않고 개인 초안을 만듭니다.','Un brouillon personnel sera créé. L’enquête en ligne et les réponses restent intactes.','Se creará un borrador personal sin modificar la encuesta publicada ni las respuestas.'],
  '仅恢复题目、标题、说明和主题，沿用当前收集设置。':['Restore the questions, title, description and theme. Current collection settings are kept.','設問、タイトル、説明、テーマを復元し、受付設定は維持します。','문항, 제목, 설명, 테마만 복원하고 현재 수집 설정을 유지합니다.','Les questions, le titre, la description et le thème seront restaurés. Les paramètres de collecte sont conservés.','Se restauran las preguntas, el título, la descripción y el tema. Se conservan los ajustes de recopilación.'],
  '草稿已恢复，请检查后发布':['Draft restored. Review before publishing.','下書きを復元しました。確認後に公開してください。','초안을 복원했습니다. 검토한 후 게시하세요.','Brouillon restauré. Vérifiez-le avant publication.','Borrador restaurado. Revísalo antes de publicar.'],
  '草稿已变更，请重新打开后再操作':['Draft changed. Reopen the editor first.','下書きが更新されました。開き直してください。','초안이 변경되었습니다. 다시 여세요.','Le brouillon a changé. Rouvrez-le.','El borrador ha cambiado. Vuelve a abrirlo.'],
  '当前版本已更改，重新加载会舍弃本机未保存的修改。':['The version changed. Reloading discards unsaved changes.','版が更新されました。再読み込みすると未保存の変更は破棄されます。','버전이 변경되었습니다. 새로고침하면 저장하지 않은 변경 사항이 삭제됩니다.','La version a changé. Recharger annulera vos modifications non enregistrées.','La versión ha cambiado. Al recargar se perderán los cambios sin guardar.'],
  '重新加载最新版本':['Reload latest version','最新版を再読み込み','최신 버전 다시 불러오기','Recharger la dernière version','Recargar la última versión'],
  '禁止复制':['Copying disabled','コピー禁止','복사 금지','Copie interdite','Copia desactivada'],
  '版本不存在':['Version not found','バージョンがありません','버전을 찾을 수 없습니다','Version introuvable','Versión no encontrada']
 }
 const lang=['en-US','ja-JP','ko-KR','fr-FR','es-ES']
 words(Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v[0]])))
 jaWords(Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v[1]])))
 const previous=window.extraText
 window.extraText=s=>rows[s]?.[lang.indexOf(document.documentElement.lang)]||previous?.(s)
})()
function revisionStamp(author,date){
 const host=$('#revisionStamp')
 if(!host)return
 const display=date instanceof Date?new Date(+date+8*3600000).toISOString():date
 host.hidden=!author
 host.innerHTML='<span>最近编辑</span> <b data-raw>'+esc(author)+'</b> · <time>'+esc(fmt(display.slice(0,19)))+'</time>'
}
function revisionPanel(kind,project,revision,cloud){
 const host=document.createElement('section')
 host.id='revisionPanel'
 host.innerHTML='<div>'+(revision.shared?'<b>团队草稿</b>':'')+
   '<small id="revisionStamp"></small>'+(!revision.canPublish?'<small>可编辑，发布须另行授权</small>':'')+'</div>'+
   '<button class="plain" id="viewSnapshot">'+icon('FileClock',16)+'版本历史</button>'
 $('.docHead').prepend(host)
 revisionStamp(revision.author,revision.date)
 $('#viewSnapshot').onclick=()=>revisionHistory(kind,project,cloud)
}
function revisionConflict(){
 if($('#revisionConflict'))return
 const box=document.createElement('div')
 box.id='revisionConflict'
 box.setAttribute('role','alert')
 box.innerHTML='<span>当前版本已更改，重新加载会舍弃本机未保存的修改。</span><button>重新加载最新版本</button>'
 $('#revisionPanel')?.after(box)
 box.querySelector('button').onclick=()=>{
  popup('重新加载最新版本','<p>当前版本已更改，重新加载会舍弃本机未保存的修改。</p><button class="primary" id="reloadLatest">重新加载最新版本</button>')
  $('#reloadLatest').onclick=()=>location.reload()
 }
}
async function revisionHistory(kind,project,cloud){
 const user=session.user,request={kind,project,user}
 if(cloud&&(!await cloud.flush()||cloud.disposed||cloud.key!=='edit-'+kind))return
 popup('版本历史','<p id="historyLoading" role="status">正在加载…</p>')
 const anchor=$('#historyLoading')
 try{
  const data=await api('revisions',{...request,action:'history'})
  if(!anchor.isConnected||!modal.open)return
  if(cloud&&data.rev!==cloud.rev)throw Error('草稿已变更，请重新打开后再操作')
  const stamp=item=>item.date?'<time>'+esc(fmt(item.date.slice(0,19)))+'</time> · <span data-raw>'+esc(item.author)+'</span>':'<span>早期版本</span>'
  const list=data.items.map((item,i)=>'<article class="revItem"><div><h3 data-raw>'+esc(item.title)+'</h3>'+
   '<small>'+stamp(item)+' · <span>'+item.count+' 题</span></small></div>'+
   '<div class="revActions">'+(item.current?'<span class="revLive">当前发布版</span>':'')+
   (!data.locked?'<button class="soft" data-restore-index="'+i+'">恢复为草稿</button>':'')+
   (data.canCopy?'<button data-restore-index="'+i+'" data-copy="1">另存为新草稿</button>':'')+'</div></article>').join('')
  popup('版本历史','<p class="hint">保留最近 20 个发布版本。恢复后需手动发布。</p>'+
   (data.locked?'<p class="hint">已有答卷，仅能恢复为独立草稿。</p>':'')+
   (data.locked&&!data.canCopy?'<p>禁止复制</p>':'')+'<section class="revList">'+list+'</section>')
  modal.className='revisionDialog'
  modal.scrollTop=0
  for(const btn of modal.querySelectorAll('[data-restore-index]')){
   btn.onclick=()=>{
    const item=data.items[Number(btn.dataset.restoreIndex)],copy=!!btn.dataset.copy
    popup(copy?'另存为新草稿':'恢复为草稿','<h3 class="revName" data-raw>'+esc(item.title)+'</h3><p>'+stamp(item)+'</p>'+
     (copy?'<p>将生成个人草稿，不改变线上问卷及已收集的答卷。</p>':
      (data.rev?'<p>将替换当前云端草稿，所有协作者将看到恢复的内容。</p>':'')+
      '<p>仅恢复题目、标题、说明和主题，沿用当前收集设置。</p>')+
     '<button class="primary wide" id="restoreVersion">确认恢复</button>')
    $('#restoreVersion').onclick=async e=>{
     const target=e.currentTarget
     target.disabled=true
     try{
      const result=await api('revisions',{...request,action:'restore',id:item.id,copy,rev:data.rev,editVersion:data.editVersion})
      if(!target.isConnected||!modal.open)return
      modal.close()
      toast('草稿已恢复，请检查后发布')
      const href=copy?'/create?draft='+result.key:'/create?edit='+encodeURIComponent(kind)+(project?'&project='+project:'')
      await navigate(href)
     }catch(err){if(target.isConnected){target.disabled=false;errorText(err)}}
    }
   }
  }
 }catch(e){if(anchor.isConnected)anchor.textContent=e.message}
}
