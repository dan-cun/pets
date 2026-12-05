import type { JourneyRecords, JourneyStage, PetExtra, PetInput, PetJourney } from '@baybridge/shared';
import { useTC } from '../lib/tc';

export const STAGE_HINTS: Record<JourneyStage, string> = {
  profile: '确认这次同行的小旅伴和目的地。', health: '把芯片、疫苗和适用检测一项项准备好。',
  documents: '在正确的日期，办好这趟需要的手续。', departure: '收好原件和行李，再检查一下运输安排。',
  exit: '到了出发地口岸，按实际办理结果记录进度。', entry: '我们到目的地了，确认入境结果和接下来的安排。',
  quarantine: '安心观察，等正式解除隔离后一起结束这段旅程。',
};
const HEALTH_IDS = new Set(['chip-scan', 'rabies-record', 'titer-report', 'vaccines']);
export function StageTasks({ stage, journey, extra, input, records, onRecords, preview, readOnly, finished, saving, onSave, onAdvance, onProfile, onMaterials, onSources }: {
  stage: JourneyStage; journey: PetJourney | null; extra: PetExtra | null; input: PetInput; records: JourneyRecords | null;
  onRecords: (records: JourneyRecords) => void; preview: boolean; readOnly: boolean; finished: boolean; saving: boolean;
  onSave: () => void; onAdvance: () => void; onProfile: () => void; onMaterials: () => void; onSources: () => void;
}) {
  const { t } = useTC();
  const editable = Boolean(journey && records && !readOnly && !finished && !preview && !saving);
  function patch<K extends keyof JourneyRecords>(key: K, value: JourneyRecords[K]) { if (records) onRecords({ ...records, [key]: value }); }
  function check(key: 'originalsConfirmed' | 'transportConfirmed' | 'exitConfirmed' | 'entryConfirmed' | 'arrived' | 'quarantineReleased', label: string) {
    return <label className="journey-record-check"><input type="checkbox" checked={records?.[key] ?? false} onChange={event => patch(key, event.target.checked)} disabled={!editable} /><span>{t(label)}</span></label>;
  }
  const docs = extra?.materials.filter(item => !HEALTH_IDS.has(item.id) && item.id !== 'return-cert') ?? [];
  const unchanged = !records || JSON.stringify(records) === JSON.stringify(journey?.records);
  return <div className="journey-stack">
    <p className="j-notice">{t(STAGE_HINTS[stage])}</p>
    {preview && <p className="j-notice amber">{t('后续要求预览，不改变当前进度。完成前一阶段后才能正式进入。')}</p>}
    {stage === 'profile' && <><p>{t('确认宠物、路线、日期、同行人数及交通方式。其余健康与手续可以随后补充。')}</p><button className="j-button" onClick={onProfile}>{t('编辑行程与宠物资料')}</button></>}
    {stage === 'health' && <><p>{t('芯片、狂犬疫苗、全面免疫及适用抗体检测由既有规则核对；缺项或日期冲突需要先处理。')}</p>{extra?.materials.filter(item => HEALTH_IDS.has(item.id)).map(item => <p key={item.id}>{t(item.label)} · {t(({ have: '已记录', missing: '待补充', expired: '已过期', pending: '待核' })[item.status])}</p>)}<button className="j-button" onClick={onProfile}>{t('补充健康资料')}</button></>}
    {stage === 'documents' && <><p className="journey-caption">{t('保存你的实际办理记录；日期与已知规则另行检查。个人确认不等于原件核验。')}</p>
      {!extra && <p role="status">{t('正在取得材料清单，请等待；暂不能提交手续记录。')}</p>}
      {docs.map(item => {
        const record = records?.documents[item.id];
        const update = (change: Partial<JourneyRecords['documents'][string]>) => records && patch('documents', { ...records.documents, [item.id]: { confirmed: false, reference: '', officiallyConfirmed: false, notApplicable: false, ...record, ...change } });
        return <fieldset className="journey-document-record" key={item.id} disabled={!editable}><legend>{t(item.label)}</legend><p>{t(item.note ?? '')}</p>
          <label className="journey-record-check"><input type="checkbox" checked={record?.confirmed ?? false} onChange={event => update({ confirmed: event.target.checked })} />{t('我已实际办妥并核对原件')}</label>
          <div className="journey-date-pair"><label>{t('签发日期')}<input className="input" type="date" value={record?.issuedOn ?? ''} onChange={event => update({ issuedOn: event.target.value || undefined })} /></label><label>{t('有效期至（如有）')}<input className="input" type="date" value={record?.expiresOn ?? ''} onChange={event => update({ expiresOn: event.target.value || undefined })} /></label></div>
          <label>{t('办理或咨询记录')}<textarea className="input" rows={2} maxLength={500} value={record?.reference ?? ''} onChange={event => update({ reference: event.target.value })} placeholder={t('记录办理机构、日期及结果，请勿填写身份证号等敏感资料')} /></label>
          <label className="journey-record-check"><input type="checkbox" checked={record?.officiallyConfirmed ?? false} onChange={event => update({ officiallyConfirmed: event.target.checked })} />{t('已向办理机构确认本项适用要求')}</label>
        </fieldset>;
      })}
    </>}
    {stage === 'departure' && <>{check('originalsConfirmed', '我已核对并随身收好本次需要的原件')}{check('transportConfirmed', '我已确认运输安排与适用的承运要求')}<button className="j-button" onClick={onMaterials}>{t('打开材料行李箱')}</button></>}
    {(stage === 'exit' || stage === 'entry') && <>
      {extra?.touchpoints.slice(0, 2).filter((_, index) => index === (stage === 'exit' ? 0 : 1)).map(item => <article className="j-card" key={item.seq}><h3>{t(item.title)}</h3><p>{t(item.place)}</p><ul>{item.docs.map(doc => <li key={doc}>{t(doc)}</li>)}</ul></article>)}
      {stage === 'exit' ? check('exitConfirmed', '我已实际完成出境办理') : <>
        {check('entryConfirmed', '我已实际完成目的地入境办理')}{check('arrived', '我和宠物已成功抵达本次目的地')}
        <label className="journey-field">{t('实际抵达日期（留空按今天记录）')}<input className="input" type="date" disabled={!editable} value={records?.actualEntryOn ?? ''} onChange={event => patch('actualEntryOn', event.target.value || undefined)} /></label>
        <label className="journey-field">{t('现场检疫／隔离安排')}<select className="input" disabled={!editable} value={records?.actualQuarantine ?? 'unknown'} onChange={event => patch('actualQuarantine', event.target.value as JourneyRecords['actualQuarantine'])}><option value="unknown">{t('尚未确认')}</option><option value="required">{t('现场安排了隔离／观察')}</option><option value="not_required">{t('现场确认无需隔离／观察')}</option></select></label>
        <p>{t(journey?.quarantineStatus === 'required' ? '仍需完成检疫／隔离观察，入境后进入下一阶段。' : journey?.quarantineStatus === 'unknown' ? '现场检疫安排或适用要求尚未确认，暂不能结束旅程。' : '按当前规则及已记录情况无需隔离；仍以现场实际安排为准。')}</p>
      </>}
      <p className="journey-caption">{t('这里只记录实际经历，不代表系统完成官方审批或放行。')}</p>
    </>}
    {stage === 'quarantine' && <>
      {check('quarantineReleased', '宠物已正式解除隔离／观察，并完成适用的领取手续')}
      <label className="journey-field">{t('解除日期')}<input className="input" type="date" disabled={!editable} value={records?.quarantineReleasedOn ?? ''} onChange={event => patch('quarantineReleasedOn', event.target.value || undefined)} /></label>
      <label className="journey-field">{t('解除或领取记录')}<textarea className="input" rows={3} disabled={!editable} maxLength={500} value={records?.quarantineReleaseReference ?? ''} onChange={event => patch('quarantineReleaseReference', event.target.value)} /></label>
      <p className="journey-caption">{t('不能只凭经过若干天自动结束，需确认实际解除结果。')}</p>
    </>}
    {!preview && journey && !finished && (readOnly ? <p className="j-notice">{t('正在回看已完成阶段，修改关键资料会触发相关阶段重新核对。')}</p> : <>
      {['documents', 'departure', 'exit', 'entry', 'quarantine'].includes(stage) && <button className="j-button" disabled={saving || !records || (stage === 'documents' && !extra)} onClick={onSave}>{t(saving ? '正在保存…' : '保存本阶段办理记录')}</button>}
      {!unchanged && <p className="j-notice amber">{t('本阶段记录尚未保存，保存后再确认推进。')}</p>}
      <div className={`j-notice ${journey.gate.allowed ? '' : 'amber'}`} role="status"><strong>{t(journey.gate.allowed ? '本阶段已具备推进条件' : '还需要处理这些事项')}</strong><ul>{journey.gate.reasons.map(reason => <li key={reason}>{t(reason)}</li>)}</ul></div>
      <button className="j-button primary" disabled={saving || !journey.gate.allowed || !unchanged} onClick={onAdvance}>{t(stage === 'quarantine' || (stage === 'entry' && journey.quarantineStatus === 'not_required') ? '确认实际完成，结束本次旅程' : '确认本阶段完成，进入下一站')}</button>
    </>)}
    <button className="j-text-button" onClick={onSources}>{t('查看适用依据')}</button>
  </div>;
}
