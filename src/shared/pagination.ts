export type PageControls = {
  page: number;
  pageSize: number;
  start: number;
  end: number;
  setPage: (page: number) => void;
  changeSize: (size: number) => void;
};
