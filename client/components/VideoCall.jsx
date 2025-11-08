import React, { useState, useEffect, useRef } from 'react';
import { startMedia } from '../utils/startMedia';
import PeerService from '../utils/peer';
import SocketService from '../utils/socket';
import { useSelector } from 'react-redux';

function VideoCall() {
  const { name, roomId } = useSelector((state) => state.user);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [peers, setPeers] = useState([]);

  const videoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnections = useRef({}); // Add this at the top of your component

  const handleStartMedia = async () => {
    try {
      const stream = await startMedia();
      setLocalStream(stream);

      stream.getTracks().forEach((track) => {
        PeerService.peerConnection.addTrack(track, stream);
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      console.error('Error starting media:', error);
    }
  };

  const createPeerConnection = (peerId) => {
    const pc = new RTCPeerConnection();

    // Add local tracks
    if (localStream) {
      localStream.getTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });
    }

    // Handle remote tracks
    pc.ontrack = (event) => {
      setRemoteStream(event.streams[0]);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        SocketService.emit('ice-candidate', {
          candidate: event.candidate,
          to: peerId,
        });
      }
    };

    peerConnections.current[peerId] = pc;
    return pc;
  };

  useEffect(() => {
    // Initialize media and socket
    handleStartMedia();
    SocketService.connect();

    // Set up WebRTC event handlers
    PeerService.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        // Send ICE candidate to all peers in the room
        peers.forEach((peerId) => {
          SocketService.emit('ice-candidate', {
            candidate: event.candidate,
            to: peerId,
          });
        });
      }
    };

    PeerService.peerConnection.ontrack = (event) => {
      console.log('Received remote track');
      setRemoteStream(event.streams[0]);
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    // Socket event handlers
    SocketService.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to signaling server');

      // Join room after connection
      SocketService.emit('join-room', {
        name,
        roomId,
      });
    });

    SocketService.on('user-joined', async (data) => {
      console.log('New user joined:', data);
      // Add new peer if not already in the array
      setPeers((prevPeers) => {
        if (!prevPeers.includes(data.id)) {
          return [...prevPeers, data.id];
        }
        return prevPeers;
      });

      try {
        const offer = await PeerService.createOffer();
        SocketService.emit('send-offer', {
          offer,
          to: data.id,
        });
      } catch (error) {
        console.error('Error creating offer:', error);
      }
    });

    SocketService.on('receive-offer', async (data) => {
      console.log('Received offer from:', data.from);
      // Add offering peer to the array if not already present
      setPeers((prevPeers) => {
        if (!prevPeers.includes(data.from)) {
          return [...prevPeers, data.from];
        }
        return prevPeers;
      });

      try {
        await PeerService.setRemoteDescription(data.offer);
        const answer = await PeerService.createAnswer();
        SocketService.emit('send-answer', {
          answer,
          to: data.from,
        });
      } catch (error) {
        console.error('Error handling offer:', error);
      }
    });

    SocketService.on('receive-answer', async (data) => {
      console.log('Received answer from:', data.from);
      try {
        await PeerService.setRemoteDescription(data.answer);
      } catch (error) {
        console.error('Error handling answer:', error);
      }
    });

    SocketService.on('ice-candidate', async (data) => {
      try {
        await PeerService.addIceCandidate(data.candidate);
      } catch (error) {
        console.error('Error adding ICE candidate:', error);
      }
    });

    // Handle peer disconnection
    SocketService.on('user-left', (data) => {
      console.log('User left:', data.userId);
      setPeers((prevPeers) => prevPeers.filter((id) => id !== data.userId));
    });

    // Cleanup function
    return () => {
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
      PeerService.closeConnection();
      SocketService.off('connect');
      SocketService.off('user-joined');
      SocketService.off('receive-offer');
      SocketService.off('receive-answer');
      SocketService.off('ice-candidate');
      SocketService.off('user-left');
    };
  }, [roomId, name]);

  return (
    <div className="video-call-container">
      <div className="status-container">
        <p>Status: {isConnected ? 'Connected' : 'Connecting...'}</p>
        <p>Room: {roomId}</p>
        <p>Name: {name}</p>
        <p>Connected Peers: {peers.length}</p>
      </div>
      <div className="video-container">
        <div className="local-video">
          <video ref={videoRef} autoPlay playsInline muted />
          <p>Local Stream</p>
        </div>
        <div className="remote-video">
          <video ref={remoteVideoRef} autoPlay playsInline />
          <p>Remote Stream</p>
        </div>
      </div>
    </div>
  );
}

export default VideoCall;
