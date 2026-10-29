import type {Page} from '@playwright/test';
export async function selectSubgroup(page:Page,id:string){
  await page.getByRole('combobox',{name:'Subgrupo',exact:true}).fill('');
  await page.locator('[role="option"][data-value="'+id+'"]').click();
}
