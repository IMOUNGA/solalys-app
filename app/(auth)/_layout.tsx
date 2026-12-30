import React from 'react';
import {Stack} from "expo-router";
import {StatusBar} from "expo-status-bar";

const AuthLayout = () => {
    return (
        <>
            <Stack>
                <Stack.Screen name="index" options={{headerShown: false}} />
                <Stack.Screen name="sign-in" options={{headerShown: false}} />
                <Stack.Screen name="sign-up" options={{headerShown: false}} />
                <Stack.Screen name="verify-email" options={{headerShown: false}} />
                <Stack.Screen name="forgot-password" options={{headerShown: false}} />
                <Stack.Screen name="reset-password" options={{headerShown: false}} />
            </Stack>
            <StatusBar style="light" />
        </>
    );
};

export default AuthLayout;
