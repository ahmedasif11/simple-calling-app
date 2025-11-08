import React from 'react';
import { useSelector } from 'react-redux';
import VideoCall from '../components/VideoCall';

function Lobby() {
  const { name, roomId } = useSelector((state) => state.user);

  console.log(name, roomId);

  return (
    <div>
      <VideoCall />
    </div>
  );
}

export default Lobby;
