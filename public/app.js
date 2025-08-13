// public/js/app.js
const socket = io();
const loginDiv = document.getElementById('login');
const chatArea = document.getElementById('chat-area');
const joinBtn = document.getElementById('joinBtn');
const leaveBtn = document.getElementById('leaveBtn');
const usernameInput = document.getElementById('username');
const roomInput = document.getElementById('room');
const messagesDiv = document.getElementById('messages');
const messageForm = document.getElementById('messageForm');
const messageInput = document.getElementById('messageInput');
const roomName = document.getElementById('roomName');
const typingDiv = document.getElementById('typing');

let username, room;
let typingTimeout;

function escapeHTML(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function addMessage(msg){
  const el = document.createElement('div');
  el.className = 'message';
  el.innerHTML = `<strong>${escapeHTML(msg.username)}</strong>: ${escapeHTML(msg.content)} <span class="time">${new Date(msg.createdAt).toLocaleTimeString()}</span>`;
  messagesDiv.appendChild(el);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

joinBtn.addEventListener('click', () => {
  username = usernameInput.value.trim();
  room = roomInput.value.trim() || 'general';
  if (!username) { alert('Please enter a name'); return; }
  loginDiv.classList.add('hidden');
  chatArea.classList.remove('hidden');
  roomName.textContent = room;
  socket.emit('joinRoom', { username, room });
});

leaveBtn.addEventListener('click', () => {
  window.location.reload();
});

socket.on('previousMessages', (msgs) => {
  messagesDiv.innerHTML = '';
  msgs.forEach(addMessage);
});

socket.on('message', (msg) => addMessage(msg));

messageForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const content = messageInput.value.trim();
  if (!content) return;
  socket.emit('chatMessage', { room, username, content });
  messageInput.value = '';
  socket.emit('stopTyping', { room, username });
});

messageInput.addEventListener('input', () => {
  socket.emit('typing', { room, username });
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit('stopTyping', { room, username });
  }, 900);
});

socket.on('typing', ({ username: who }) => {
  typingDiv.textContent = `${who} is typing...`;
});
socket.on('stopTyping', () => { typingDiv.textContent = ''; });

socket.on('userJoined', ({ username: who }) => {
  const el = document.createElement('div');
  el.className = 'system';
  el.textContent = `${who} joined the room.`;
  messagesDiv.appendChild(el);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
});

socket.on('userLeft', ({ username: who }) => {
  const el = document.createElement('div');
  el.className = 'system';
  el.textContent = `${who} left the room.`;
  messagesDiv.appendChild(el);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
});
