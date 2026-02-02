/**
 * API client for The Auction backend
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface ApiError {
	detail: string | { message: string; success: boolean };
}

export class ApiClient {
	private baseUrl: string;
	private token: string | null = null;

	constructor(baseUrl: string = API_BASE_URL) {
		this.baseUrl = baseUrl;
		// Load token from localStorage if available
		if (typeof window !== "undefined") {
			this.token = localStorage.getItem("auth_token");
		}
	}

	setToken(token: string | null) {
		this.token = token;
		if (typeof window !== "undefined") {
			if (token) {
				localStorage.setItem("auth_token", token);
			} else {
				localStorage.removeItem("auth_token");
			}
		}
	}

		getToken(): string | null {
			// Always check localStorage to ensure we have the latest token
			if (typeof window !== "undefined") {
				const storedToken = localStorage.getItem("auth_token");
				if (storedToken !== this.token) {
					this.token = storedToken;
				}
			}
			return this.token;
		}

	private async request<T>(
		endpoint: string,
		options: RequestInit = {}
	): Promise<T> {
		const url = `${this.baseUrl}${endpoint}`;
		
		// Build headers object
		const headers = new Headers();
		
		// Add default Content-Type
		headers.set("Content-Type", "application/json");
		
		// Merge existing headers from options
		if (options.headers) {
			if (options.headers instanceof Headers) {
				options.headers.forEach((value, key) => {
					headers.set(key, value);
				});
			} else if (Array.isArray(options.headers)) {
				options.headers.forEach(([key, value]) => {
					headers.set(key, value);
				});
			} else {
				// Plain object
				Object.entries(options.headers).forEach(([key, value]) => {
					headers.set(key, String(value));
				});
			}
		}
		
		// Add authorization token if available (always get fresh token)
		const token = this.getToken();
		if (token) {
			headers.set("Authorization", `Bearer ${token}`);
		}

		try {
			const method = options.method || "GET";
			const token = this.getToken();
			console.log(`Making ${method} request to: ${url}`);
			console.log("Token present:", !!token);
			console.log("Base URL:", this.baseUrl);
			console.log("Headers:", Object.fromEntries(headers.entries()));
			
			// Build fetch options - ensure headers are set correctly
			const fetchOptions: RequestInit = {
				method: method,
				headers: headers,
			};
			
			// Add body if present (for POST, PUT, etc.)
			if (options.body) {
				fetchOptions.body = options.body;
			}
			
			// Add other options (like credentials, cache, etc.) but don't override headers
			if (options.credentials) fetchOptions.credentials = options.credentials;
			if (options.cache) fetchOptions.cache = options.cache;
			if (options.mode) fetchOptions.mode = options.mode;
			
			console.log("Fetch options:", {
				method: fetchOptions.method,
				hasBody: !!fetchOptions.body,
				bodySize: fetchOptions.body ? new Blob([fetchOptions.body as string]).size : 0,
				headersCount: headers.size,
			});
			
			let response: Response;
			try {
				response = await fetch(url, fetchOptions);
				
				// Handle 307/308 redirects for POST/PUT requests by retrying with the redirect URL
				if ((response.status === 307 || response.status === 308) && (method === "POST" || method === "PUT")) {
					const location = response.headers.get("Location");
					if (location) {
						console.log(`Following redirect from ${url} to ${location}`);
						// Retry with the redirect URL, preserving the body
						response = await fetch(location, fetchOptions);
					}
				}
			} catch (networkError) {
				// Handle network errors (server down, CORS, connection refused, etc.)
				console.error("Network error:", networkError);
				const errorMessage = networkError instanceof Error 
					? networkError.message 
					: "Failed to connect to server";
				
				// Check if it's a CORS error
				if (errorMessage.includes("CORS") || errorMessage.includes("Failed to fetch")) {
					throw new Error(
						`Cannot connect to backend server. Please ensure the backend is running at ${this.baseUrl}`
					);
				}
				
				throw new Error(`Network error: ${errorMessage}`);
			}
			
			console.log(`Response received - Status: ${response.status}, OK: ${response.ok}`);

			console.log(`Response status: ${response.status}`);

			if (!response.ok) {
				// Try to get response text first to check if there's content
				const responseText = await response.text();
				let error: ApiError;
				
				if (responseText.trim()) {
					try {
						const parsed = JSON.parse(responseText);
						// Check if parsed result is an empty object or has no detail
						if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
							error = parsed;
						} else {
							error = { detail: response.statusText || `HTTP ${response.status}` };
						}
					} catch {
						// Not valid JSON, use the text as detail
						error = { detail: responseText || response.statusText || `HTTP ${response.status}` };
					}
				} else {
					// Empty response body
					error = { detail: response.statusText || `HTTP ${response.status} - No response body` };
				}
				
				console.error("API error response:", error);
				console.error("Response status:", response.status);
				console.error("Response statusText:", response.statusText);
				console.error("Response body:", responseText || "(empty)");
				
				throw new Error(
					typeof error.detail === "string"
						? error.detail
						: error.detail.message || `An error occurred (HTTP ${response.status})`
				);
			}

			// Handle 204 No Content
			if (response.status === 204) {
				return null as T;
			}

			return response.json();
		} catch (error) {
			// Better error logging - handle different error types
			const errorMessage = error instanceof Error ? error.message : String(error);
			const errorInfo = {
				errorType: error?.constructor?.name || typeof error,
				errorMessage: errorMessage,
				errorStack: error instanceof Error ? error.stack : undefined,
				url,
				method: options.method || "GET",
				baseUrl: this.baseUrl,
			};
			console.error("Request error details:", errorInfo);
			console.error("Raw error:", error);
			
			// Handle network errors (failed to fetch)
			const isNetworkError = error instanceof TypeError || 
				errorMessage.includes("fetch") || 
				errorMessage.includes("Failed to fetch") ||
				errorMessage.includes("NetworkError") ||
				errorMessage.includes("Network request failed") ||
				errorMessage.includes("Load failed");
				
			if (isNetworkError) {
				// Check if it's a CORS error
				const isCorsError = errorMessage.includes("CORS") || 
					errorMessage.includes("cross-origin") ||
					errorMessage.includes("Access-Control") ||
					errorMessage.includes("preflight");
				
				let errorMsg = `Failed to connect to server at ${url}.\n`;
				errorMsg += `Base URL: ${this.baseUrl}\n`;
				if (isCorsError) {
					errorMsg += "CORS error detected. Please check backend CORS configuration.\n";
				} else {
					errorMsg += "Possible causes:\n";
					errorMsg += "1) Backend not running or not accessible\n";
					errorMsg += "2) Wrong URL (check NEXT_PUBLIC_API_URL in .env.local)\n";
					errorMsg += "3) SSL/Certificate issue\n";
					errorMsg += "4) Network connectivity issue\n";
					errorMsg += "5) Backend crashed or error occurred\n";
				}
				errorMsg += "\nCheck browser Network tab for more details.";
				throw new Error(errorMsg);
			}
			// Re-throw other errors
			throw error;
		}
	}

	async get<T>(endpoint: string): Promise<T> {
		return this.request<T>(endpoint, { method: "GET" });
	}

	async post<T>(endpoint: string, data?: unknown): Promise<T> {
		// Remove undefined values from the data before stringifying
		const cleanData = data ? this.removeUndefined(data) : undefined;
		return this.request<T>(endpoint, {
			method: "POST",
			body: cleanData ? JSON.stringify(cleanData) : undefined,
		});
	}

	private removeUndefined(obj: unknown): unknown {
		if (obj === null || obj === undefined) {
			return obj;
		}
		if (Array.isArray(obj)) {
			return obj.map(item => this.removeUndefined(item));
		}
		if (typeof obj === 'object') {
			const cleaned: Record<string, unknown> = {};
			for (const [key, value] of Object.entries(obj)) {
				if (value !== undefined) {
					cleaned[key] = this.removeUndefined(value);
				}
			}
			return cleaned;
		}
		return obj;
	}

	async put<T>(endpoint: string, data?: unknown): Promise<T> {
		return this.request<T>(endpoint, {
			method: "PUT",
			body: data ? JSON.stringify(data) : undefined,
		});
	}

	async delete<T>(endpoint: string): Promise<T> {
		return this.request<T>(endpoint, { method: "DELETE" });
	}
}

// Create a singleton instance
export const apiClient = new ApiClient();

// Auth API
export const authApi = {
	register: async (data: { name: string; email: string; password: string }) => {
		return apiClient.post("/api/auth/register", data);
	},

	login: async (email: string, password: string) => {
		const formData = new URLSearchParams();
		formData.append("username", email);
		formData.append("password", password);

		const url = `${API_BASE_URL}/api/auth/login`;
		console.log("Login request to:", url);
		console.log("API_BASE_URL:", API_BASE_URL);

		try {
			const response = await fetch(url, {
				method: "POST",
				headers: {
					"Content-Type": "application/x-www-form-urlencoded",
				},
				body: formData.toString(),
			});

			console.log("Login response status:", response.status, response.statusText);

			if (!response.ok) {
				// Try to get response text first to check if there's content
				const responseText = await response.text();
				let error: ApiError;
				
				if (responseText.trim()) {
					try {
						const parsed = JSON.parse(responseText);
						// Check if parsed result is an empty object or has no detail
						if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
							error = parsed;
						} else {
							error = { detail: response.statusText || `HTTP ${response.status}` };
						}
					} catch {
						// Not valid JSON, use the text as detail
						error = { detail: responseText || response.statusText || `HTTP ${response.status}` };
					}
				} else {
					// Empty response body
					error = { detail: response.statusText || `HTTP ${response.status} - No response body` };
				}
				
				console.error("Login error response:", error);
				console.error("Response status:", response.status);
				console.error("Response body:", responseText || "(empty)");
				
				throw new Error(
					typeof error.detail === "string"
						? error.detail
						: error.detail.message || `Login failed (HTTP ${response.status})`
				);
			}

			const data = await response.json();
			apiClient.setToken(data.access_token);
			return data;
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error);
			console.error("Login error:", errorMessage);
			console.error("Full error:", error);
			
			// Provide helpful error message
			if (errorMessage.includes("fetch") || errorMessage.includes("Failed to fetch")) {
				throw new Error(
					`Failed to connect to backend at ${url}. ` +
					`Check that NEXT_PUBLIC_API_URL is set correctly in .env.local. ` +
					`Current URL: ${API_BASE_URL}`
				);
			}
			throw error;
		}
	},

	logout: () => {
		apiClient.setToken(null);
	},

	getCurrentUser: async () => {
		return apiClient.get("/api/auth/me");
	},

	updateUser: async (userId: number, data: { name?: string; email?: string; password?: string; profile_picture?: string }) => {
		return apiClient.put(`/api/users/${userId}`, data);
	},

	getUserById: async (userId: number) => {
		return apiClient.get<User>(`/api/users/${userId}`);
	},

	deleteUser: async (userId: number) => {
		return apiClient.delete<void>(`/api/users/${userId}`);
	},
};

// Auction API
export const auctionApi = {
	getUserAuctions: async () => {
		return apiClient.get<Auction[]>("/api/auctions/my");
	},

	getAllAuctions: async () => {
		// Get all active auctions (public endpoint if available, otherwise use authenticated)
		return apiClient.get<Auction[]>("/api/auctions/");
	},

	getAuctionsByCategory: async (categoryId: number) => {
		return apiClient.get<Auction[]>(`/api/auctions/category/${categoryId}`);
	},

	getAuctionsByUser: async (userId: number) => {
		return apiClient.get<Auction[]>(`/api/auctions/user/${userId}`);
	},

	getWonAuctions: async () => {
		return apiClient.get<Auction[]>("/api/auctions/won");
	},

	getLostAuctions: async () => {
		return apiClient.get<Auction[]>("/api/auctions/lost");
	},

	searchAuctions: async (query: string) => {
		return apiClient.get<Auction[]>(`/api/auctions/search?q=${encodeURIComponent(query)}`);
	},

	createAuction: async (data: AuctionCreate) => {
		return apiClient.post<Auction>("/api/auctions/", data);
	},

	getAuction: async (id: number) => {
		return apiClient.get<Auction>(`/api/auctions/${id}`);
	},

	deleteAuction: async (id: number) => {
		return apiClient.delete<void>(`/api/auctions/${id}`);
	},
};

// Bid API
export interface Bid {
	id: number;
	auction_id: number;
	bidder_id: number;
	amount: number;
	created_at: string;
}

export interface BidCreate {
	amount: number;
}

export const bidApi = {
	placeBid: async (auctionId: number, data: BidCreate) => {
		return apiClient.post<Bid>(`/api/bid/auction/${auctionId}`, data);
	},

	getBidsForAuction: async (auctionId: number) => {
		return apiClient.get<Bid[]>(`/api/bid/auction/${auctionId}`);
	},
};

// Category API
export const categoryApi = {
	getCategories: async () => {
		return apiClient.get<Category[]>("/api/category/");
	},

	createCategory: async (data: CategoryCreate) => {
		return apiClient.post<Category>("/api/category/", data);
	},
};

// Types
export interface AuctionUser {
	id: number;
	name: string;
	rating: number;
	profile_picture?: string | null;
}

export interface AuctionCategory {
	id: number;
	name: string;
}

export interface Auction {
	id: number;
	title: string;
	description: string | null;
	location: string | null;
	starting_bid: number;
	current_bid: number;
	reserve_price: number | null;
	end_time: string;
	images: string[];
	status: string;
	seller_id: number;
	category_id: number;
	created_at: string;
	last_updated_at: string;
	seller?: AuctionUser | null;
	category?: AuctionCategory | null;
}

export interface AuctionCreate {
	title: string;
	description?: string;
	location?: string;
	starting_bid: number;
	reserve_price?: number;
	end_time: string;
	images?: string[];
	category_id: number;
}

export interface Category {
	id: number;
	name: string;
}

export interface CategoryCreate {
	name: string;
}

// Message interfaces
export interface Message {
	id: number;
	sender_id: number;
	recipient_id: number;
	subject: string | null;
	content: string;
	is_read: boolean;
	created_at: string;
	sender_name?: string | null;
	recipient_name?: string | null;
}

export interface MessageCreate {
	recipient_id: number;
	subject?: string | null;
	content: string;
}

// Notification interfaces
export interface Notification {
	id: number;
	user_id: number;
	message: string;
	type?: string | null;
	related_auction_id?: number | null;
	is_read: boolean;
	created_at: string;
}

export interface NotificationCreate {
	user_id: number;
	message: string;
	type?: string | null;
	related_auction_id?: number | null;
}

// Message API
export const messageApi = {
	getReceivedMessages: async (): Promise<Message[]> => {
		return apiClient.get<Message[]>("/api/messages/received");
	},

	getSentMessages: async (): Promise<Message[]> => {
		return apiClient.get<Message[]>("/api/messages/sent");
	},

	getConversation: async (userId: number): Promise<Message[]> => {
		return apiClient.get<Message[]>(`/api/messages/conversation/${userId}`);
	},

	sendMessage: async (data: MessageCreate): Promise<Message> => {
		return apiClient.post<Message>("/api/messages/", data);
	},

	markAsRead: async (messageId: number): Promise<Message> => {
		return apiClient.put<Message>(`/api/messages/${messageId}/read`);
	},

	deleteMessage: async (messageId: number): Promise<void> => {
		return apiClient.delete(`/api/messages/${messageId}`);
	},

	getUnreadCount: async (): Promise<{ count: number }> => {
		return apiClient.get<{ count: number }>("/api/messages/unread/count");
	},
};

// Notification API
export const notificationApi = {
	getNotifications: async (): Promise<Notification[]> => {
		return apiClient.get<Notification[]>("/api/notifications/");
	},

	createNotification: async (data: NotificationCreate): Promise<Notification> => {
		return apiClient.post<Notification>("/api/notifications/", data);
	},

	markAsRead: async (notificationId: number): Promise<Notification> => {
		return apiClient.put<Notification>(`/api/notifications/${notificationId}/read`);
	},

	deleteNotification: async (notificationId: number): Promise<void> => {
		return apiClient.delete(`/api/notifications/${notificationId}`);
	},
};

// Rating interfaces
export interface Rating {
	id: number;
	rating: number;
	comment: string | null;
	rated_user_id: number;
	rater_user_id: number;
	created_at: string;
	rater?: {
		id: number;
		name: string;
	} | null;
}

export interface RatingCreate {
	rated_user_id: number;
	rating: number;
	comment?: string | null;
}

// Rating API
export const ratingApi = {
	createRating: async (data: RatingCreate): Promise<Rating> => {
		return apiClient.post<Rating>("/api/rating/", data);
	},

	getRatingsForUser: async (userId: number): Promise<Rating[]> => {
		return apiClient.get<Rating[]>(`/api/users/${userId}/ratings`);
	},

	getRating: async (ratingId: number): Promise<Rating> => {
		return apiClient.get<Rating>(`/api/rating/${ratingId}`);
	},

	updateRating: async (ratingId: number, data: RatingCreate): Promise<Rating> => {
		return apiClient.put<Rating>(`/api/rating/${ratingId}`, data);
	},

	deleteRating: async (ratingId: number): Promise<void> => {
		return apiClient.delete(`/api/rating/${ratingId}`);
	},
};

