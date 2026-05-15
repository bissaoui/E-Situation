import React from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRealtimeVoiceAssistant, VoiceChatMessage } from '../hooks/useRealtimeVoiceAssistant';
import { Colors } from '../theme/colors';

export default function VoiceAssistantScreen() {
  const {
    messages,
    liveTranscript,
    state,
    statusMessage,
    isListening,
    toggle,
    clear,
  } = useRealtimeVoiceAssistant();

  const helperText =
    statusMessage ||
    (isListening
      ? 'Parlez maintenant. Le son est envoye en direct au backend.'
      : 'Appuyez sur Parler pour discuter avec Ollama.');

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Assistant vocal</Text>
      <Text style={styles.subheading}>
        Conversation vocale temps reel avec Faster-Whisper, FastAPI et Ollama.
      </Text>

      <View style={styles.statusCard}>
        <View style={[styles.statusDot, isListening && styles.statusDotActive]} />
        <Text style={[styles.statusText, state === 'error' && styles.statusTextError]}>
          {helperText}
        </Text>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ChatBubble item={item} />}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Aucun message pour le moment. Lancez le micro et posez une question.
          </Text>
        }
        contentContainerStyle={styles.chatContent}
      />

      {!!liveTranscript && (
        <View style={styles.liveTranscript}>
          <Text style={styles.liveLabel}>Vous dites</Text>
          <Text style={styles.liveText}>{liveTranscript}</Text>
        </View>
      )}

      <View style={styles.actions}>
        <TouchableOpacity style={styles.clearBtn} onPress={clear}>
          <Text style={styles.clearBtnText}>Effacer</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.micBtn, isListening && styles.micBtnActive]}
          onPress={toggle}
        >
          <Text style={[styles.micBtnText, isListening && styles.micBtnTextActive]}>
            {isListening ? 'Arreter' : 'Parler'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function ChatBubble({ item }: { item: VoiceChatMessage }) {
  const isUser = item.role === 'user';
  const isSystem = item.role === 'system';

  return (
    <View
      style={[
        styles.bubble,
        isUser && styles.userBubble,
        isSystem && styles.systemBubble,
      ]}
    >
      <Text style={[styles.bubbleRole, isUser && styles.userBubbleRole]}>
        {isUser ? 'Vous' : isSystem ? 'Systeme' : 'Assistant'}
      </Text>
      <Text style={[styles.bubbleText, isUser && styles.userBubbleText]}>
        {item.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightBackground,
    padding: 16,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.onSurface,
  },
  subheading: {
    marginTop: 6,
    fontSize: 13,
    color: Colors.outline,
    lineHeight: 19,
  },
  statusCard: {
    marginTop: 16,
    borderRadius: 14,
    backgroundColor: Colors.white,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.outline,
  },
  statusDotActive: {
    backgroundColor: Colors.greenPrimary,
  },
  statusText: {
    flex: 1,
    color: Colors.onSurface,
    fontSize: 13,
  },
  statusTextError: {
    color: Colors.error,
  },
  chatContent: {
    paddingVertical: 16,
    gap: 10,
  },
  emptyText: {
    color: Colors.outline,
    textAlign: 'center',
    marginTop: 50,
    lineHeight: 20,
  },
  bubble: {
    maxWidth: '88%',
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 14,
    alignSelf: 'flex-start',
  },
  userBubble: {
    backgroundColor: Colors.greenPrimary,
    alignSelf: 'flex-end',
  },
  systemBubble: {
    backgroundColor: Colors.goldContainer,
    alignSelf: 'center',
  },
  bubbleRole: {
    color: Colors.outline,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  userBubbleRole: {
    color: Colors.greenContainer,
  },
  bubbleText: {
    color: Colors.onSurface,
    fontSize: 14,
    lineHeight: 20,
  },
  userBubbleText: {
    color: Colors.white,
  },
  liveTranscript: {
    borderWidth: 1,
    borderColor: Colors.greenPrimary,
    borderRadius: 14,
    padding: 12,
    backgroundColor: Colors.greenContainer,
  },
  liveLabel: {
    color: Colors.greenPrimary,
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 4,
  },
  liveText: {
    color: Colors.onSurface,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  clearBtn: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  clearBtnText: {
    color: Colors.outline,
    fontWeight: '700',
  },
  micBtn: {
    flex: 1,
    backgroundColor: Colors.greenPrimary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  micBtnActive: {
    backgroundColor: Colors.goldSecondary,
  },
  micBtnText: {
    color: Colors.white,
    fontWeight: '800',
    fontSize: 15,
  },
  micBtnTextActive: {
    color: Colors.white,
  },
});
