import {selectSubgroup} from './section-helpers';
import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';

const headers={'X-Local-User':'10000000-0000-4000-8000-000000000001'};
async function rpc(page:Page,name:string,params:Record<string,unknown>){
  const response=await page.request.post('/__local/rpc/'+name,{headers,data:params});
  expect(response.ok()).toBeTruthy();return response.json();
}
async function createList(page:Page){
  const id=crypto.randomUUID(),session=crypto.randomUUID(),title='Prueba de rutas '+Date.now();
  await rpc(page,'create_quotation_list',{p_id:id,p_title:title});
  const lease=await rpc(page,'acquire_list_lease',{p_list:id,p_session:session});
  await rpc(page,'save_quotation_list',{p_list:id,p_session:session,p_token:lease.token,p_revision:0,p_title:title,p_reference:'EQUIPO-RUTAS',p_notes:'',p_ot:'OT-RUTAS',p_items:[]});
  await rpc(page,'release_list_lease',{p_list:id,p_session:session,p_token:lease.token});
  const all=await (await page.request.get('/__local/lists',{headers})).json();
  return all.find((quote:{id:string})=>quote.id===id) as {id:string;list_code:string;title:string};
}
async function removeList(page:Page,quote:{id:string}){
  const session=crypto.randomUUID();const lease=await rpc(page,'acquire_list_lease',{p_list:quote.id,p_session:session});
  expect(lease.acquired).toBe(true);
  await rpc(page,'delete_quotation_list',{p_list:quote.id,p_session:session,p_token:lease.token});
}

test('manual links, filters and pagination survive reload and browser history; missing routes are clear',async({page})=>{
  await page.goto('/');await expect(page).toHaveURL(/\/manuales$/);
  await page.getByRole('button',{name:'Consultar repuestos BTI VPS SCALER — 2018084',exact:true}).click();
  await expect(page).toHaveURL(/\/manuales\/[0-9a-f-]+$/);
  const firstUrl=page.url();
  const sections=await (await page.request.get('/__local/sections?manual='+new URL(firstUrl).pathname.split('/').pop(),{headers})).json();
  const first=sections.find((item:{kind:string})=>item.kind==='subgroup');const group=first.id;
  await selectSubgroup(page,group);
  await page.getByRole('button',{name:'Resultados siguientes de repuestos',exact:true}).click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(page.locator('.part-row .position')).toHaveText(Array.from({length:10},(_,i)=>String(i+11)));
  const filteredUrl=page.url();await page.reload();
  await expect(page.getByRole('combobox',{name:'Subgrupo',exact:true})).toHaveValue(first.title);
  await expect(page.getByRole('navigation',{name:'Paginación de repuestos'})).toContainText('Página 2 de');
  await page.getByRole('button',{name:'Cambiar manual',exact:true}).click();await page.getByRole('dialog',{name:'Seleccionar manual'}).getByLabel('Buscar manual',{exact:true}).fill('4266660');await page.getByRole('dialog',{name:'Seleccionar manual'}).getByRole('button',{name:'Seleccionar Dana Spicer — Transmission R32362-633',exact:true}).click();const secondUrl=page.url();expect(secondUrl).not.toContain(new URL(firstUrl).pathname);
  await page.goBack();await expect(page).toHaveURL(filteredUrl);await expect(page.getByRole('combobox',{name:'Subgrupo',exact:true})).toHaveValue(first.title);
  await page.goForward();await expect(page).toHaveURL(secondUrl);
  await page.getByLabel('Buscar repuesto').fill('GEAR');await page.getByLabel('Registros por página de repuestos',{exact:true}).selectOption('20');
  await page.reload();await expect(page.getByLabel('Buscar repuesto')).toHaveValue('GEAR');await expect(page.getByLabel('Registros por página de repuestos',{exact:true})).toHaveValue('20');
  await page.goto('/ruta-inexistente');await expect(page.getByRole('heading',{name:'Página no encontrada',exact:true})).toBeVisible();
  await page.goto('/manuales/no-existe');await expect(page.getByRole('heading',{name:'Manual no encontrado',exact:true})).toBeVisible();
  await page.goto('/listas/LISREP999999999');await expect(page.getByRole('heading',{name:'Lista no encontrada',exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Lista activa'})).toBeHidden();
});

test('direct list links are read-only; edit reload resumes its lease and a second tab cannot edit',async({page,browser})=>{
  const quote=await createList(page),path='/listas/'+quote.list_code;
  await page.goto(path);await expect(page.getByLabel('OT',{exact:true})).toHaveValue('OT-RUTAS');
  await expect(page.getByLabel('OT',{exact:true})).toHaveAttribute('readonly','');
  const checkSession=crypto.randomUUID(),available=await rpc(page,'acquire_list_lease',{p_list:quote.id,p_session:checkSession});expect(available.acquired).toBe(true);
  await rpc(page,'release_list_lease',{p_list:quote.id,p_session:checkSession,p_token:available.token});
  await page.getByRole('button',{name:'Editar lista',exact:true}).click();await expect(page).toHaveURL(new RegExp(path+'/editar$'));
  await page.getByLabel('OT',{exact:true}).fill('OT-RECARGA');await expect(page.getByText('Cambios guardados',{exact:true})).toBeVisible();
  await page.reload();await expect(page.getByLabel('OT',{exact:true})).toHaveValue('OT-RECARGA');
  await expect(page.getByLabel('OT',{exact:true})).not.toHaveAttribute('readonly','');
  const context=await browser.newContext();const other=await context.newPage();await other.goto(path+'/editar');
  await expect(other.getByRole('heading',{name:'No se puede editar esta lista',exact:true})).toBeVisible();
  await expect(other.getByRole('alert')).toContainText('está editando');await other.getByRole('button',{name:'Ver lista',exact:true}).click();
  await expect(other).toHaveURL(new RegExp(path+'$'));await expect(other.getByLabel('OT',{exact:true})).toHaveAttribute('readonly','');
  await page.getByRole('button',{name:'Terminar edición',exact:true}).click();await expect(page).toHaveURL(/\/listas$/);
  await other.getByRole('button',{name:'Editar lista',exact:true}).click();await expect(other.getByLabel('OT',{exact:true})).not.toHaveAttribute('readonly','');
  await other.getByRole('button',{name:'Terminar edición',exact:true}).click();await expect(other).toHaveURL(/\/listas$/);
  await context.close();await removeList(page,quote);
  await page.goto(path);await expect(page.getByRole('heading',{name:'Lista no encontrada',exact:true})).toBeVisible();
});

test('Back and Forward use the same draft guard; failed saves keep the current route',async({page})=>{
  const quote=await createList(page),path='/listas/'+quote.list_code;
  await page.goto('/listas?q='+quote.list_code);const row=page.locator('.list-row').filter({hasText:quote.title});
  await row.getByRole('button',{name:'Editar',exact:true}).click();await expect(page).toHaveURL(new RegExp(path+'/editar$'));
  await page.getByLabel('OT',{exact:true}).fill('OT-HISTORIAL');await page.evaluate(()=>history.back());
  const guard=page.getByRole('dialog',{name:'Hay cambios sin guardar'});await expect(guard).toBeVisible();
  await guard.getByRole('button',{name:'Seguir editando',exact:true}).click();await expect(guard).toBeHidden();await expect(page).toHaveURL(new RegExp(path+'/editar$'));
  await expect(page.getByLabel('OT',{exact:true})).toHaveValue('OT-HISTORIAL');
  await page.evaluate(()=>history.back());await guard.getByRole('button',{name:'Guardar y salir',exact:true}).click();
  await expect(page).toHaveURL('/listas?q='+quote.list_code);await expect(row).toContainText('OT-HISTORIAL');await expect(page.getByRole('region',{name:'Lista activa'})).toBeHidden();
  await page.goForward();await expect(page.getByLabel('OT',{exact:true})).toHaveValue('OT-HISTORIAL');
  const saveRoute='**/__local/rpc/save_quotation_list';await page.route(saveRoute,route=>route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:'Fallo de guardado de rutas'})}));
  await page.getByLabel('OT',{exact:true}).fill('OT-NO-PERSISTIDA');await page.evaluate(()=>history.back());
  await guard.getByRole('button',{name:'Guardar y salir',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Fallo de guardado de rutas');
  await expect(page).toHaveURL(new RegExp(path+'/editar$'));await expect(page.getByLabel('OT',{exact:true})).toHaveValue('OT-NO-PERSISTIDA');
  await page.unroute(saveRoute);await page.evaluate(()=>history.back());await guard.getByRole('button',{name:'Descartar cambios',exact:true}).click();
  await expect(page).toHaveURL('/listas?q='+quote.list_code);await expect(row).toContainText('OT-HISTORIAL');
  await page.reload();await expect(page.getByLabel('Buscar lista',{exact:true})).toHaveValue(quote.list_code);await removeList(page,quote);
});
