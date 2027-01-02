import React, { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { GRADERS } from '../recognition/slabBarcode';
import { colors, common } from '../theme';

/** Asks who graded the scanned slab. Mounted once per scan. */
export default function SlabSheet({ cert, initialGrader, busy, onContinue, onCancel }) {
  const [grader, setGrader] = useState(initialGrader);
  const disabled = !grader || busy;

  return (
    <Modal transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">Who graded this slab?</Text>
          <Text style={styles.cert} selectable>Cert {cert}</Text>
          <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel="Grading company">
            {GRADERS.map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.segment, grader === g && styles.segmentOn]}
                onPress={() => setGrader(g)}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityLabel={g}
                accessibilityState={{ selected: grader === g, checked: grader === g, disabled: busy }}
              >
                <Text style={[styles.segmentText, grader === g && styles.segmentTextOn]}>{g}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[common.button, disabled && styles.off]}
            onPress={() => onContinue(grader)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={busy ? 'Looking up cert' : 'Continue'}
            accessibilityState={{ disabled, busy }}
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Continue</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel">
            <Text style={styles.cancel}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.surface, padding: 20, paddingBottom: 32, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  cert: { color: colors.muted, marginTop: 4, marginBottom: 16 },
  segments: { flexDirection: 'row', backgroundColor: colors.raised, borderRadius: 12, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 13, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.primary },
  segmentText: { color: colors.text, fontWeight: '600' },
  segmentTextOn: { color: '#fff', fontWeight: '600' },
  off: { opacity: 0.5 },
  cancel: { color: colors.link, textAlign: 'center', marginTop: 16 },
});
