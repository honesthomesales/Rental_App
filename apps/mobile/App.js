import { SafeAreaView, Platform, Alert } from 'react-native';
import Constants from 'expo-constants';
import { WebView } from 'react-native-webview';

// Update this URL with your actual GitHub Pages URL
// Format: https://YOUR_USERNAME.github.io/Rental_App/
// For testing - using GitHub Pages (if local doesn't work)
const SITE_URL = 'https://honesthomesales.github.io/Rental_App/';

export default function App() {
  return (
    <SafeAreaView style={{ flex: 1, paddingTop: Platform.OS === 'android' ? Constants.statusBarHeight : 0 }}>
      <WebView
        source={{ uri: SITE_URL }}
        style={{ flex: 1 }}
        originWhitelist={['*']}
        allowsInlineMediaPlayback
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        setSupportMultipleWindows={false}
        startInLoadingState
        onLoadStart={() => console.log('WebView loading started')}
        onLoadEnd={() => console.log('WebView loading finished')}
        onError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          console.warn('WebView error: ', nativeEvent);
          Alert.alert('WebView Error', `Error: ${nativeEvent.description}`);
        }}
        onHttpError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          console.warn('WebView HTTP error: ', nativeEvent);
          Alert.alert('HTTP Error', `Status: ${nativeEvent.statusCode}`);
        }}
        onMessage={(event) => {
          console.log('WebView message: ', event.nativeEvent.data);
        }}
      />
    </SafeAreaView>
  );
}
