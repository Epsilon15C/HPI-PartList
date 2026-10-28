import {useOutletContext} from 'react-router-dom';
import type {UseQueryResult} from '@tanstack/react-query';
import type {Manual,Part,PartsPage,Section,Quote,QuoteItem} from './types';

export type Editor={quote:Quote;items:QuoteItem[];session:string;token:string;valid:boolean};
export type LastAddition={listId:string;itemId:string;partNumber:string;quantity:number;previousQuantity:string|number|null;afterQuantity:number};
export type PageControls={page:number;pageSize:number;start:number;end:number;setPage:(page:number)=>void;changeSize:(size:number)=>void};
export type WorkspaceContext={
  manuals:UseQueryResult<Manual[],Error>;activeManual?:Manual;sections:UseQueryResult<Section[],Error>;parts:UseQueryResult<PartsPage,Error>;
  lists:UseQueryResult<Quote[],Error>;filteredLists:Quote[];listSearch:string;setListSearch:(value:string)=>void;listPagination:PageControls;
  editor:Editor|null;activeQuote?:Quote;displayedItems:QuoteItem[];lastAddition:LastAddition|null;working:boolean;saving:boolean;
  showReview:(itemId?:string)=>void;undoAddition:()=>void;selectManual:(id:string)=>void;
  openManualPicker:()=>void;backToLibrary:()=>void;
  group:string;setGroup:(value:string)=>void;section:string;setSection:(value:string)=>void;search:string;setSearch:(value:string)=>void;query:string;
  quantities:Record<string,string>;setQuantity:(id:string,value:string)=>void;addedQuantities:Map<string,number>;
  addPart:(part:Part)=>Promise<void>;openPdf:(manual:Manual,page:number)=>void;
  page:number;pageSize:number;setPage:(page:number)=>void;setPageSize:(size:number)=>void;
  execute:(action:()=>Promise<void>)=>Promise<void>;newList:()=>void;
  openView:(quote:Quote)=>Promise<void>;startEditing:(quote:Quote)=>Promise<void>;duplicate:(quote:Quote)=>Promise<void>;
  exportSaved:(quote:Quote)=>Promise<void>;requestDelete:(quote:Quote)=>void;
  activity:'add'|'review';itemPagination:PageControls;focusItemId:string|null;
  patchQuote:(patch:Partial<Quote>)=>void;patchItem:(id:string,patch:Partial<QuoteItem>)=>void;removeItem:(id:string)=>void;
};
export function useWorkspace(){return useOutletContext<WorkspaceContext>();}
