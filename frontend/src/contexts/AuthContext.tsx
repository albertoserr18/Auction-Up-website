"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { authApi, apiClient } from "@/lib/api";

interface User {
	id: number;
	name: string;
	email: string;
	role: string;
	rating: number;
	profile_picture?: string | null;
}

interface AuthContextType {
	user: User | null;
	isAuthenticated: boolean;
	isLoading: boolean;
	login: (token: string) => void;
	logout: () => void;
	refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const [user, setUser] = useState<User | null>(null);
	const [isLoading, setIsLoading] = useState(true);

		const checkAuth = async () => {
		try {
			const token = apiClient.getToken();
			if (!token) {
				setUser(null);
				setIsLoading(false);
				return;
			}

			const userData = await authApi.getCurrentUser();
			setUser(userData as User);
		} catch (error) {
			// Token is invalid or expired
			console.log("Authentication failed, clearing token:", error);
			apiClient.setToken(null);
			setUser(null);
		} finally {
			setIsLoading(false);
		}
	};

	useEffect(() => {
		checkAuth();
	}, []);

	const login = (token: string) => {
		apiClient.setToken(token);
		checkAuth();
	};

	const logout = () => {
		authApi.logout();
		setUser(null);
	};

	const refreshUser = async () => {
		await checkAuth();
	};

	return (
		<AuthContext.Provider
			value={{
				user,
				isAuthenticated: !!user,
				isLoading,
				login,
				logout,
				refreshUser,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (context === undefined) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
}

