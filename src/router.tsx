import {createBrowserRouter,Navigate} from 'react-router-dom';
import App from './App';
import ManualsPage from './pages/ManualsPage';
import ManualLibraryPage from './pages/ManualLibraryPage';
import ListsPage from './pages/ListsPage';
import QuotePage from './pages/QuotePage';
import NotFoundPage from './pages/NotFoundPage';

export const router=createBrowserRouter([{
  path:'/',element:<App/>,children:[
    {index:true,element:<Navigate to="/manuales" replace/>},
    {path:'ingresar',element:<Navigate to="/manuales" replace/>},
    {path:'manuales',element:<ManualLibraryPage/>},
    {path:'manuales/:manualId',element:<ManualsPage/>},
    {path:'listas',element:<ListsPage/>},
    {path:'listas/:listCode',element:<QuotePage/>},
    {path:'listas/:listCode/editar',element:<QuotePage/>},
    {path:'listas/:listCode/agregar',element:<QuotePage/>},
    {path:'*',element:<NotFoundPage/>},
  ],
}]);
