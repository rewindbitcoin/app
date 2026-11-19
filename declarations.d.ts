declare module '*.svg' {
  import React from 'react';
  import { SvgProps } from 'react-native-svg';
  const content: React.FC<SvgProps>;
  export default content;
}

declare namespace NodeJS {
  interface ProcessEnv {
    // Expo only inlines EXPO_PUBLIC_ values accessed with dot notation.
    EXPO_PUBLIC_REWIND_SPECULOS?: string;
  }
}
