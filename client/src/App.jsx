import { Routes, Route } from 'react-router-dom';
import Lobby from '../pages/Lobby';
import Room from '../pages/Room';
import { Provider } from 'react-redux';
import store from '../store/store';

function App() {
  return (
    <>
      <Provider store={store}>
        <Routes>
          <Route path="/" element={<Lobby />} />
          <Route path="/room/:roomId" element={<Room />}></Route>
        </Routes>
      </Provider>
    </>
  );
}

export default App;
