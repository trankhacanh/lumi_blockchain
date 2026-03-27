import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import SignIn from './SignIn';
import SignUp from './SignUp';

const AuthScreen: React.FC = () => {
  const [showSignup, setShowSignup] = useState(false);

  return (
    <View style={styles.container}>
      {showSignup ? (
        <SignUp onSwitchToSignin={() => setShowSignup(false)} />
      ) : (
        <SignIn onSwitchToSignup={() => setShowSignup(true)} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
});

export default AuthScreen;