import {test,expect} from '@playwright/test';

test('manual library searches supplied metadata and keeps its filters in the URL',async({page})=>{
  const available=await (await page.request.get('/__local/manuals',{headers:{'X-Local-User':'10000000-0000-4000-8000-000000000001'}})).json();
  const partRequests:string[]=[];page.on('request',request=>{if(request.url().includes('/__local/parts?'))partRequests.push(request.url());});
  await page.goto('/manuales');
  await expect(page.getByRole('heading',{name:'Biblioteca de manuales.',exact:true})).toBeVisible();
  await expect(page.locator('.library-row')).toHaveCount(Math.min(10,available.length));await expect(page.locator('.catalog-panel')).toBeHidden();expect(partRequests).toEqual([]);
  const bti=page.locator('.library-row').filter({hasText:'BTI VPS SCALER'});await expect(bti).toContainText('Mining Scaler');await expect(bti).toContainText('VPS25');await expect(bti).toContainText('No aplica');
  await page.getByLabel('Buscar manual',{exact:true}).fill('4266660');await expect(page.locator('.library-row')).toHaveCount(1);
  const dana=page.locator('.library-row').filter({hasText:'R32362-633'});await expect(dana).toContainText('DANA SPICER');await expect(dana).toContainText('Componente');await expect(dana).toContainText('Eje Transmisión');await expect(dana).toContainText('4266660');await expect(dana).toContainText('Sin código');
  await page.getByLabel('Buscar manual',{exact:true}).fill('dana eje 4266660');await expect(page.locator('.library-row')).toHaveCount(1);
  await page.getByLabel('Buscar manual',{exact:true}).fill('DANASPICER');await expect(page.locator('.library-row')).toHaveCount(Math.min(10,available.filter((m:{manufacturer:string})=>m.manufacturer==='DANA SPICER').length));
  await page.getByRole('button',{name:'Limpiar filtros',exact:true}).click();await page.getByLabel('Filtrar manuales por marca').selectOption('DANA SPICER');
  await page.getByLabel('Filtrar manuales por clase').selectOption('Componente');await page.getByLabel('Filtrar manuales por modelo').selectOption('R32362-633');
  const url=page.url();await page.reload();await expect(page).toHaveURL(url);await expect(page.getByLabel('Filtrar manuales por marca')).toHaveValue('DANA SPICER');await expect(page.locator('.library-row')).toHaveCount(1);
  await page.getByRole('button',{name:'Consultar repuestos Dana Spicer — Transmission R32362-633',exact:true}).click();
  await expect(page.locator('.catalog-panel')).toBeVisible();await expect(page.getByRole('region',{name:'Biblioteca de manuales'})).toBeHidden();await expect(page.locator('.manual-identification')).toContainText('4266660');
  await page.getByRole('button',{name:'← Volver a biblioteca',exact:true}).click();await expect(page).toHaveURL(url);await expect(page.locator('.library-row')).toHaveCount(1);
  await page.screenshot({path:'test-results/manual-library-desktop.png',fullPage:true});
});

test('library handles 50 manuals with 10, 20 and 40 record blocks and combined filters',async({page})=>{
  const base=await (await page.request.get('/__local/manuals',{headers:{'X-Local-User':'10000000-0000-4000-8000-000000000001'}})).json();
  // Browser-only catalog fixtures; no synthetic manuals are written to the database.
  const catalog=Array.from({length:50},(_,index)=>({...base[index%2],id:'90000000-0000-4000-8000-'+String(index+1).padStart(12,'0'),title:'Manual de prueba '+String(index+1).padStart(2,'0'),model:'MODELO-'+String(index+1),document_code:'DOC-'+String(index+1),edition_revision:'A'}));
  await page.route('**/__local/manuals',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(catalog)}));
  await page.goto('/manuales');await expect(page.locator('.library-row')).toHaveCount(10);
  const size=page.getByLabel('Registros por página de manuales',{exact:true});await expect(size).toHaveValue('10');
  await page.getByRole('button',{name:'Resultados siguientes de manuales',exact:true}).click();await expect(page.locator('.library-row').first()).toContainText('Manual de prueba 11');
  await size.selectOption('20');await expect(page.locator('.library-row')).toHaveCount(20);await size.selectOption('40');await expect(page.locator('.library-row')).toHaveCount(40);
  await page.getByRole('button',{name:'Resultados siguientes de manuales',exact:true}).click();await expect(page.locator('.library-row')).toHaveCount(10);
  await page.getByLabel('Filtrar manuales por marca').selectOption('DANA SPICER');await expect(page.locator('.library-row')).toHaveCount(25);
  await page.getByLabel('Buscar manual',{exact:true}).fill('no-hay-este-modelo');await expect(page.locator('.library-row')).toHaveCount(0);await expect(page.getByRole('heading',{name:'No hay manuales que coincidan'})).toBeVisible();
});

test('manual picker changes component/equipment without losing the active list',async({page})=>{
  await page.goto('/manuales');await page.getByRole('button',{name:'Nueva lista',exact:true}).click();const title='Prueba de selector '+Date.now();
  await page.getByPlaceholder('Ej. Mantenimiento Scaler — Octubre').fill(title);await page.getByRole('button',{name:'Crear lista',exact:true}).click();
  const active=page.getByRole('region',{name:'Lista activa'});const code=await active.locator('.list-code').innerText();
  await expect(page.getByRole('heading',{name:'Selecciona un manual para agregar repuestos',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Buscar manual',exact:true}).click();const picker=page.getByRole('dialog',{name:'Seleccionar manual'});
  await picker.getByLabel('Filtrar manuales por marca').selectOption('DANA SPICER');await picker.getByLabel('Buscar manual',{exact:true}).fill('4266660');await picker.getByRole('button',{name:'Seleccionar Dana Spicer — Transmission R32362-633',exact:true}).click();
  await expect(active).toContainText(code);await expect(page.locator('.manual-identification')).toContainText('R32362-633');
  await page.getByLabel('Buscar repuesto',{exact:true}).fill('239927');await page.getByRole('button',{name:'Agregar 239927',exact:true}).first().click();
  await page.getByRole('button',{name:'Ver ítem agregado',exact:true}).click();await expect(page.locator('.review-item')).toHaveCount(1);await page.getByLabel('Categoría de 239927',{exact:true}).selectOption('original');await expect(page.getByText('Cambios guardados',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Agregar repuestos',exact:true}).click();await page.getByRole('button',{name:'Cambiar manual',exact:true}).click();await picker.getByRole('button',{name:'Seleccionar BTI VPS SCALER — 2018084',exact:true}).click();
  await expect(active).toContainText(code);await expect(page.locator('.selection-summary')).toContainText('1 ítems');await expect(page.locator('.manual-identification')).toContainText('VPS25');await expect(page.locator('.manual-identification')).toContainText('No aplica');
  await page.getByRole('button',{name:'Terminar edición',exact:true}).click();await page.getByLabel('Buscar lista',{exact:true}).fill(code);
  const row=page.locator('.list-row').filter({hasText:title});await row.getByRole('button',{name:'Eliminar '+title,exact:true}).click();await page.getByRole('dialog',{name:'¿Eliminar esta lista?'}).getByRole('button',{name:'Eliminar lista',exact:true}).click();await expect(row).toBeHidden();
});
