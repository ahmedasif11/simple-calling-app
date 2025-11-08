export async function startMedia() {
  try {
    const mediaStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    return mediaStream;
  } catch (error) {
    console.error('Error starting media:', error);
    throw error;
  }
}

export default startMedia;
