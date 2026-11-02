import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {selectSubgroup} from './section-helpers';
const headers={'X-Local-User':'10000000-0000-4000-8000-000000000001'};
const catalog=JSON.parse(readFileSync('data/generated/catalog.json','utf8')).find((c:any)=>c.manual.code==='bti-vps-scaler');
async function newList(page:any,section:any){
 await page.goto('/manuales/'+catalog.manual.id);
 await page.getByRole('button',{name:'Nueva lista',exact:true}).click();
 const title='Lote subgrupo '+Date.now();
 await page.getByPlaceholder('Ej. Mantenimiento Scaler — Octubre').fill(title);
 await page.getByRole('button',{name:'Crear lista',exact:true}).click();
 const code=await page.locator('.list-code').first().innerText();
 await expect(page.getByRole('button',{name:'Agregar repuestos del subgrupo',exact:true})).toBeDisabled();
 await selectSubgroup(page,section.id);return {title,code};
}
async function removeList(page:any,quote:any){
 await expect(page.locator('.save-status')).toContainText(/cambios guardados/i);
 await page.getByRole('button',{name:'Terminar edición',exact:true}).click();
 await page.getByLabel('Buscar lista',{exact:true}).fill(quote.code);
 await page.locator('.list-row').filter({hasText:quote.title}).getByRole('button',{name:'Eliminar '+quote.title,exact:true}).click();
 await page.getByRole('dialog',{name:'¿Eliminar esta lista?'}).getByRole('button',{name:'Eliminar lista',exact:true}).click();
}
test('bulk subgroup spans every page, ignores search, keeps choices, skips duplicates and safely undoes',async({page})=>{
 const section=catalog.sections.find((s:any)=>s.title==='628-7732 VPS25H LP15 EMR3 Console Assembly');
 const source=catalog.part_occurrences.filter((p:any)=>p.section_id===section.id);
 const valid=source.filter((p:any)=>p.classification==='part');expect(valid.length).toBeGreaterThan(40);
 const unique=valid.filter((p:any)=>Number(p.quantity_numeric)>0&&valid.filter((q:any)=>q.part_number===p.part_number).length===1);
 const first=unique[0],second=unique[1];
 const quote=await newList(page,section);
 await page.getByLabel('Buscar repuesto',{exact:true}).fill(first.part_number);
 const row=page.locator('.part-row').filter({has:page.getByRole('button',{name:'Agregar '+first.part_number,exact:true})});
 await row.getByRole('spinbutton').fill('3');await row.getByRole('combobox').selectOption('original');
 await row.getByRole('button',{name:'Agregar '+first.part_number,exact:true}).click();
 await page.getByLabel('Buscar repuesto',{exact:true}).fill(second.part_number);
 const secondRow=page.locator('.part-row').filter({has:page.getByRole('button',{name:'Agregar '+second.part_number,exact:true})});
 await secondRow.getByRole('spinbutton').fill('7');await secondRow.getByRole('combobox').selectOption('alternative');
 const open=page.getByRole('button',{name:'Agregar repuestos del subgrupo',exact:true});
 await open.click();const dialog=page.getByRole('dialog',{name:'Agregar repuestos del subgrupo',exact:true});
 await expect(dialog.getByText('Ya presentes',{exact:true}).locator('..')).toContainText('1 omitida');
 await expect(dialog.getByText('Se agregarán',{exact:true}).locator('..')).toContainText((valid.length-1)+' piezas');
 const missing=valid.filter((p:any)=>!p.quantity_numeric||Number(p.quantity_numeric)<=0).length;
 await expect(dialog.getByText('Pendientes de cantidad',{exact:true}).locator('..')).toContainText(String(missing));
 const confirm=dialog.getByRole('button',{name:'Agregar '+(valid.length-1)+' piezas',exact:true});await expect(confirm).toBeDisabled();
 await expect(dialog.getByLabel('Cantidad del lote '+second.part_number+' posición '+second.position,{exact:true})).toHaveValue('7');
 await dialog.getByLabel('Categoría de nuevos repuestos',{exact:true}).selectOption('third_party');
 await expect(dialog.locator('tbody')).toContainText('ALTERNATIVO');
 await page.keyboard.press('Escape');await expect(dialog).toBeHidden();
 await expect(page.locator('.selection-summary strong')).toHaveText('1 ítems');
 // A failed complete-subgroup read must not append a partial first page.
 await page.route('**/__local/parts?**',route=>{
  const url=new URL(route.request().url());
  return url.searchParams.get('pageSize')==='40'&&url.searchParams.get('page')==='1'
   ? route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:'Lectura incompleta de prueba'})}):route.continue();
 });
 await open.click();await expect(dialog.getByRole('alert')).toBeVisible();
 await expect(dialog.getByRole('button',{name:/Agregar \d+ piezas/})).toBeDisabled();
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();await page.unroute('**/__local/parts?**');
 await open.click();await expect(confirm).toBeDisabled();
 await dialog.getByLabel('Categoría de nuevos repuestos',{exact:true}).selectOption('third_party');
 while(await dialog.locator('input[aria-invalid="true"]').count())await dialog.locator('input[aria-invalid="true"]').first().fill('2');
 await page.screenshot({path:'test-results/bulk-subgroup-dialog.png',fullPage:true});
 await confirm.click();await expect(dialog).toBeHidden();
 await expect(page.locator('.selection-summary strong')).toHaveText(valid.length+' ítems');
 await expect(page.locator('.addition-notice')).toContainText('Se agregaron '+(valid.length-1)+' piezas');
 await expect(page.locator('.save-status')).toContainText(/cambios guardados/i);
 const lists=await (await page.request.get('/__local/lists',{headers})).json();const saved=lists.find((q:any)=>q.list_code===quote.code);
 const items=await (await page.request.get('/__local/items?list='+saved.id,{headers})).json();
 expect(items).toHaveLength(valid.length);
 expect(items.find((i:any)=>i.occurrence_id===first.id)).toMatchObject({category:'original'});
 expect(Number(items.find((i:any)=>i.occurrence_id===first.id).quantity)).toBe(3);
 expect(items.find((i:any)=>i.occurrence_id===second.id)).toMatchObject({category:'alternative'});
 expect(Number(items.find((i:any)=>i.occurrence_id===second.id).quantity)).toBe(7);
 expect(items.filter((i:any)=>i.category==='third_party')).toHaveLength(valid.length-2);
 await page.getByRole('button',{name:'Deshacer adición',exact:true}).click();
 await expect(page.locator('.selection-summary strong')).toHaveText('1 ítems');
 await open.click();await expect(confirm).toBeDisabled();
 while(await dialog.locator('input[aria-invalid="true"]').count())await dialog.locator('input[aria-invalid="true"]').first().fill('2');
 await confirm.click();await page.getByRole('button',{name:'Revisar lista',exact:true}).first().click();
 await page.getByLabel('Cantidad solicitada '+second.part_number,{exact:true}).fill('9');
 await page.getByRole('button',{name:'Agregar repuestos',exact:true}).click();
 await page.getByRole('button',{name:'Deshacer adición',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Hay cambios posteriores');
 await expect(page.locator('.selection-summary strong')).toHaveText(valid.length+' ítems');
 await removeList(page,quote);
});

test('bulk summary excludes informational rows and requires a concrete subgroup',async({page})=>{
 const section=catalog.sections.find((s:any)=>s.kind==='subgroup'&&catalog.part_occurrences.some((p:any)=>p.section_id===s.id&&p.classification!=='part'));
 const quote=await newList(page,section);
 const rows=catalog.part_occurrences.filter((p:any)=>p.section_id===section.id);
 const info=rows.filter((p:any)=>p.classification!=='part').length;
 const open=page.getByRole('button',{name:'Agregar repuestos del subgrupo',exact:true});await open.click();
 const dialog=page.getByRole('dialog',{name:'Agregar repuestos del subgrupo',exact:true});
 await expect(dialog.getByText('Registros informativos',{exact:true}).locator('..')).toContainText(info+' '+(info===1?'omitido':'omitidos'));
 await expect(dialog.locator('tbody tr')).toHaveCount(rows.length-info);
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
 await expect(page.locator('.selection-summary strong')).toHaveText('0 ítems');
 await page.getByRole('button',{name:'Terminar edición',exact:true}).click();
 await page.getByLabel('Buscar lista',{exact:true}).fill(quote.code);
 await page.locator('.list-row').filter({hasText:quote.title}).getByRole('button',{name:'Eliminar '+quote.title,exact:true}).click();
 await page.getByRole('dialog',{name:'¿Eliminar esta lista?'}).getByRole('button',{name:'Eliminar lista',exact:true}).click();
});
