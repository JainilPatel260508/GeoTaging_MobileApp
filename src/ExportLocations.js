import React, { useRef, useState } from 'react';
import { Text } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { locationCollection, shareCollection } from './geojson';
import { Button, s } from './ui';

async function writeExport(json) {
  const file = new File(Paths.cache, 'plantation-locations-' + Date.now() + '.geojson');
  file.create();
  await file.write(json);
  // Android recipients can still be reading this file after the chooser closes.
  return file.uri;
}

function openShareSheet(uri) {
  return Sharing.shareAsync(uri, { mimeType: 'application/geo+json', dialogTitle: 'Share plantation locations' });
}

export default function ExportLocations({ records }) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function exportLocations() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const collection = locationCollection(records);
    const count = collection.features.length;
    const skipped = records.length - count;
    const summary = count ? `${count} valid ${count === 1 ? 'location' : 'locations'}.` : 'No valid locations to export.';
    const status = `${summary} Skipped: ${skipped}.`;
    setMessage(status);
    try {
      await shareCollection(collection, writeExport, openShareSheet);
    } catch {
      setMessage(status + ' Could not export or open sharing. Please try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <>
    <Button secondary title={busy ? 'Preparing export…' : 'Export all saved locations'}
      disabled={busy} onPress={exportLocations} />
    {!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}
  </>;
}
