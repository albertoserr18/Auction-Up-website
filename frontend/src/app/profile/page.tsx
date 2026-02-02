"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { User as UserIcon, Upload, Image as ImageIcon, Star, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { auctionApi, categoryApi, apiClient, Auction, AuctionCreate, Category, authApi, ratingApi, Rating } from "@/lib/api";
import { toast } from "sonner";
import { CountUp } from "@/components/CountUp";
import { X } from "lucide-react";
import { useWebSocket } from "@/hooks/useWebSocket";

export default function ProfilePage() {
	const { user, isAuthenticated, isLoading, logout, refreshUser } = useAuth();
	const router = useRouter();
	const [userAuctions, setUserAuctions] = useState<Auction[]>([]);
	const [loadingAuctions, setLoadingAuctions] = useState(true);
	const [wonAuctions, setWonAuctions] = useState<Auction[]>([]);
	const [loadingWonAuctions, setLoadingWonAuctions] = useState(true);
	const [categories, setCategories] = useState<Category[]>([]);
	const [loadingCategories, setLoadingCategories] = useState(true);
	const [userRatings, setUserRatings] = useState<Rating[]>([]);
	const [loadingRatings, setLoadingRatings] = useState(true);
	const [isInitialLoad, setIsInitialLoad] = useState(true);
	const isAdmin = user?.role === "admin";
	const [deletingRatingId, setDeletingRatingId] = useState<number | null>(null);
	
	// Get token for WebSocket
	const token = apiClient.getToken();
	
	// Set up WebSocket connection for real-time rating updates
	const { isConnected } = useWebSocket({
		token: token || null,
		onMessage: (event) => {
			console.log("WebSocket event received on profile page:", event);
			
			// Check if this rating update is for the current user
			if (event.type === "rating_created" || event.type === "rating_updated" || event.type === "rating_deleted") {
				const ratedUserId = event.data?.rated_user_id;
				if (ratedUserId === user?.id) {
					console.log("Rating update for current user, refreshing reviews...");
					// Refresh reviews when a rating is created/updated/deleted for this user
					// Pass true to indicate this is a refresh, not initial load
					loadUserRatings(true);
					// Also refresh user data to get updated average rating
					refreshUser();
				}
			}
		},
	});
	
	// Edit profile state
	const [showEditModal, setShowEditModal] = useState(false);
	const [editForm, setEditForm] = useState({
		name: "",
		email: "",
		password: "",
		confirmPassword: "",
		profilePicture: "",
	});
	const [isUpdating, setIsUpdating] = useState(false);

	// Create listing form state
	const [listingForm, setListingForm] = useState<AuctionCreate>({
		title: "",
		description: "",
		location: "",
		starting_bid: 0,
		reserve_price: undefined,
		end_time: "",
		images: [],
		category_id: 1, // Default category
	});
	const [uploadedImages, setUploadedImages] = useState<string[]>([]);
	const [isCreating, setIsCreating] = useState(false);

	useEffect(() => {
		if (!isLoading && !isAuthenticated) {
			router.push("/sign-in");
			return;
		}

		if (isAuthenticated && user) {
			loadUserAuctions();
			loadWonAuctions();
			loadCategories();
			loadUserRatings();
		}
	}, [isAuthenticated, isLoading, user, router]);

		// Poll for review updates every 30 seconds if WebSocket is not connected (fallback)
	useEffect(() => {
		if (!isAuthenticated || !user || isConnected) return;

		const pollInterval = setInterval(() => {
			console.log("Polling for review updates (WebSocket not connected)...");
			loadUserRatings(true); // Pass true to indicate this is a refresh
		}, 30000); // Poll every 30 seconds

		return () => clearInterval(pollInterval);
	}, [isAuthenticated, user, isConnected]);

	// Initialize edit form when user data is available
	useEffect(() => {
		if (user) {
			setEditForm({
				name: user.name || "",
				email: user.email || "",
				password: "",
				confirmPassword: "",
				profilePicture: user.profile_picture || "",
			});
		}
	}, [user]);


	const loadUserAuctions = async () => {
		try {
			setLoadingAuctions(true);
			const auctions = await auctionApi.getUserAuctions();
			setUserAuctions(auctions);
		} catch (error) {
			toast.error("Failed to load auctions", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
		} finally {
			setLoadingAuctions(false);
		}
	};

	const loadCategories = async () => {
		try {
			setLoadingCategories(true);
			console.log("Loading categories...");
			const categoriesData = await categoryApi.getCategories();
			console.log("Categories loaded:", categoriesData);
			setCategories(categoriesData);
			// Set default category if available and form is using default
			if (categoriesData.length > 0) {
				setListingForm((prev) => ({
					...prev,
					category_id: prev.category_id === 1 ? categoriesData[0].id : prev.category_id,
				}));
			} else {
				console.warn("No categories found in database");
			}
		} catch (error) {
			console.error("Error loading categories:", error);
			toast.error("Failed to load categories", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
			// Set empty array on error so dropdown shows "No categories available"
			setCategories([]);
		} finally {
			setLoadingCategories(false);
			console.log("Category loading finished");
		}
	};

	const loadUserRatings = async (isRefresh = false) => {
		if (!user) {
			console.log("loadUserRatings: No user, skipping");
			return;
		}
		try {
			setLoadingRatings(true);
			console.log("Loading ratings for user:", user.id);
			console.log("API endpoint:", `/api/auth/users/${user.id}/ratings`);
			const ratings = await ratingApi.getRatingsForUser(user.id);
			console.log("Ratings loaded successfully:", ratings);
			console.log("Number of ratings:", ratings?.length || 0);
			setUserRatings(ratings || []);
			setIsInitialLoad(false);
		} catch (error) {
			console.error("Error loading ratings:", error);
			console.error("Error details:", {
				message: error instanceof Error ? error.message : String(error),
				userId: user?.id,
				errorType: error?.constructor?.name,
				stack: error instanceof Error ? error.stack : undefined,
			});
			// Don't show toast for empty results, only for actual errors
			// Also don't show toast on refresh to avoid annoying notifications
			if (!isRefresh && error instanceof Error && !error.message.includes("404")) {
				toast.error("Failed to load reviews", {
					description: error.message,
				});
			}
			// Only clear reviews on initial load error, not on refresh error
			if (!isRefresh) {
				setUserRatings([]);
			}
			setIsInitialLoad(false);
		} finally {
			setLoadingRatings(false);
		}
	};

	const loadWonAuctions = async () => {
		try {
			setLoadingWonAuctions(true);
			const auctions = await auctionApi.getWonAuctions();
			setWonAuctions(auctions);
		} catch (error) {
			console.error("Error loading won auctions:", error);
			setWonAuctions([]);
		} finally {
			setLoadingWonAuctions(false);
		}
	};


	const handleDeleteRating = async (ratingId: number) => {
		try {
			setDeletingRatingId(ratingId);
			await ratingApi.deleteRating(ratingId);
			toast.success("Review deleted successfully");
			loadUserRatings(true);
			refreshUser();
		} catch (error) {
			console.error("Error deleting review:", error);
			toast.error("Failed to delete review", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
		} finally {
			setDeletingRatingId(null);
		}
	};

	const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (!files) return;

		// Convert to base64 or URLs (simplified - in production, upload to server)
		const newImages: string[] = [];
		Array.from(files).forEach((file) => {
			const reader = new FileReader();
			reader.onloadend = () => {
				if (reader.result) {
					newImages.push(reader.result as string);
					if (newImages.length === files.length) {
						setUploadedImages([...uploadedImages, ...newImages]);
					}
				}
			};
			reader.readAsDataURL(file);
		});
	};

	const handleOpenEditModal = () => {
		if (user) {
			setEditForm({
				name: user.name || "",
				email: user.email || "",
				password: "",
				confirmPassword: "",
				profilePicture: user.profile_picture || "",
			});
			setShowEditModal(true);
		}
	};

	const handleCloseEditModal = () => {
		setShowEditModal(false);
		setEditForm({
			name: "",
			email: "",
			password: "",
			confirmPassword: "",
			profilePicture: "",
		});
	};

	const handleProfilePictureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		// Check file type
		if (!file.type.startsWith("image/")) {
			toast.error("Please select an image file");
			return;
		}

		// Check file size (max 5MB)
		if (file.size > 5 * 1024 * 1024) {
			toast.error("Image size must be less than 5MB");
			return;
		}

		// Convert to base64
		const reader = new FileReader();
		reader.onloadend = () => {
			if (reader.result) {
				setEditForm({ ...editForm, profilePicture: reader.result as string });
			}
		};
		reader.readAsDataURL(file);
	};

	const handleUpdateProfile = async () => {
		if (!user) return;

		// Validate password if provided
		if (editForm.password) {
			if (editForm.password.length < 6) {
				toast.error("Password must be at least 6 characters long");
				return;
			}
			if (editForm.password !== editForm.confirmPassword) {
				toast.error("Passwords do not match");
				return;
			}
		}

		// Validate name
		if (!editForm.name || editForm.name.trim().length === 0) {
			toast.error("Name cannot be empty");
			return;
		}

		try {
			setIsUpdating(true);
			
			// Build update data - only include fields that have changed (email is excluded)
			const updateData: { name?: string; password?: string; profile_picture?: string } = {};
			
			if (editForm.name !== user.name) {
				updateData.name = editForm.name.trim();
			}
			
			if (editForm.password) {
				updateData.password = editForm.password;
			}

			// Handle profile picture - check if it changed
			const currentProfilePicture = user.profile_picture || "";
			if (editForm.profilePicture !== currentProfilePicture) {
				// If profilePicture is empty string, set to undefined to remove it
				updateData.profile_picture = editForm.profilePicture || undefined;
			}

			// Only make API call if there are changes
			if (Object.keys(updateData).length === 0) {
				toast.info("No changes to save");
				handleCloseEditModal();
				return;
			}

			await authApi.updateUser(user.id, updateData);
			toast.success("Profile updated successfully!");
			
			// Refresh user data
			await refreshUser();
			
			handleCloseEditModal();
		} catch (error) {
			console.error("Error updating profile:", error);
			toast.error("Failed to update profile", {
				description: error instanceof Error ? error.message : "An error occurred",
			});
		} finally {
			setIsUpdating(false);
		}
	};

	const handleCreateListing = async () => {
		if (!listingForm.title || !listingForm.description) {
			toast.error("Please fill in all required fields");
			return;
		}

		if (!listingForm.end_time) {
			toast.error("Please select an end time for the auction");
			return;
		}

		if (listingForm.starting_bid <= 0) {
			toast.error("Starting bid must be greater than 0");
			return;
		}

		if (!listingForm.category_id) {
			toast.error("Please select a category");
			return;
		}

		try {
			setIsCreating(true);
			
			// Convert datetime-local to ISO string format (UTC)
			// datetime-local gives us "YYYY-MM-DDTHH:mm" without timezone
			// We need to treat it as local time and convert to UTC
			let endTimeISO = listingForm.end_time;
			if (endTimeISO) {
				try {
					// Parse the datetime-local string
					// Split into date and time parts
					const [datePart, timePart] = endTimeISO.split('T');
					if (!datePart || !timePart) {
						throw new Error("Invalid datetime format");
					}
					
					// Extract components
					const [year, month, day] = datePart.split('-').map(Number);
					const [hours, minutes] = timePart.split(':').map(Number);
					
					// Create a date object using local time components
					// This ensures it's treated as local time, not UTC
					const dateObj = new Date(year, month - 1, day, hours, minutes, 0, 0);
					
					// Check if the date is valid
					if (isNaN(dateObj.getTime())) {
						console.error("Invalid date object created from:", listingForm.end_time);
						throw new Error("Invalid date format - unable to parse datetime");
					}
					
					// Check if the selected time is in the future
					const now = Date.now();
					if (dateObj.getTime() <= now) {
						const diffMs = dateObj.getTime() - now;
						const diffMinutes = Math.floor(diffMs / (1000 * 60));
						console.warn("Selected time is not in the future. Difference:", diffMinutes, "minutes");
						toast.error("End time must be in the future");
						setIsCreating(false);
						return;
					}
					
					// Convert to ISO string (UTC)
					endTimeISO = dateObj.toISOString();
					
					// Validate the ISO string is valid
					if (!endTimeISO || endTimeISO === "Invalid Date") {
						console.error("Failed to convert to ISO string:", dateObj, listingForm.end_time);
						throw new Error("Invalid date format - unable to convert to ISO string");
					}
				} catch (error) {
					console.error("Error converting datetime:", error);
					console.error("Input datetime:", listingForm.end_time);
					toast.error("Invalid date format. Please select a valid end time.", {
						description: error instanceof Error ? error.message : "An error occurred while processing the date."
					});
					setIsCreating(false);
					return;
				}
			}
			
			// Validate end_time before sending
			if (!endTimeISO || typeof endTimeISO !== 'string' || endTimeISO.length === 0) {
				toast.error("Invalid end time. Please select a valid end time.");
				setIsCreating(false);
				return;
			}
			
			// Verify the ISO string is valid by parsing it
			const testDate = new Date(endTimeISO);
			if (isNaN(testDate.getTime())) {
				console.error("Generated invalid ISO date string:", endTimeISO);
				toast.error("Invalid end time format. Please try again.");
				setIsCreating(false);
				return;
			}
			
			// Build auction data, only including defined values
			const auctionData: any = {
				title: listingForm.title,
				starting_bid: listingForm.starting_bid,
				end_time: endTimeISO,
				category_id: listingForm.category_id,
				images: uploadedImages || [],
			};
			
			// Only add optional fields if they have values
			if (listingForm.description) {
				auctionData.description = listingForm.description;
			}
			if (listingForm.location) {
				auctionData.location = listingForm.location;
			}
			if (listingForm.reserve_price !== undefined && listingForm.reserve_price !== null) {
				auctionData.reserve_price = listingForm.reserve_price;
			}
			
			// Check if user is authenticated
			if (!apiClient.getToken()) {
				toast.error("You must be logged in to create a listing");
				router.push("/sign-in");
				return;
			}
			
			// Log data size to check if images are too large
			const dataString = JSON.stringify(auctionData);
			const dataSizeKB = (new Blob([dataString]).size / 1024).toFixed(2);
			console.log("Creating auction with data:", {
				title: auctionData.title,
				starting_bid: auctionData.starting_bid,
				category_id: auctionData.category_id,
				imageCount: uploadedImages.length,
			});
			console.log("Request data size:", dataSizeKB, "KB");
			console.log("API Base URL:", process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000");
			console.log("Auth token present:", !!apiClient.getToken());
			
			// Warn if request is very large
			if (parseFloat(dataSizeKB) > 1000) {
				console.warn("Request is very large (>1MB). This might cause issues.");
				toast.warning("Request is very large. Consider reducing image sizes.");
			}
			
			console.log("About to call auctionApi.createAuction...");
			const newAuction = await auctionApi.createAuction(auctionData);
			console.log("Auction created successfully:", newAuction);
			
			console.log("Auction created successfully:", newAuction);
			toast.success("Listing created successfully!");
			setListingForm({
				title: "",
				description: "",
				location: "",
				starting_bid: 0,
				reserve_price: undefined,
				end_time: "",
				images: [],
				category_id: categories.length > 0 ? categories[0].id : 1,
			});
			setUploadedImages([]);
			loadUserAuctions();
		} catch (error) {
			console.error("Error creating listing:", error);
			const errorMessage = error instanceof Error ? error.message : "An error occurred";
			
			// Check if it's a network error
			if (errorMessage.includes("fetch") || errorMessage.includes("Failed to fetch")) {
				toast.error("Failed to connect to server", {
					description: "Please make sure the backend server is running on http://localhost:8000",
				});
			} else {
				toast.error("Failed to create listing", {
					description: errorMessage,
				});
			}
		} finally {
			setIsCreating(false);
		}
	};

	if (isLoading) {
		return (
			<div className="container mx-auto py-10 text-center">
				<p>Loading...</p>
			</div>
		);
	}

	if (!user) {
		return null;
	}

	return (
		<div className="min-h-screen">
			{/* Top Section */}
			<section className="py-8 bg-gray-900 relative">
				<div className="container mx-auto px-6">
					<div className="flex items-center justify-between">
					<div className="flex items-center gap-4">
						{/* Profile Picture */}
						<div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden border-2 border-gray-700 relative">
							{user.profile_picture ? (
								user.profile_picture.startsWith('data:') ? (
									<img
										src={user.profile_picture}
										alt={user.name}
										className="w-full h-full object-cover"
									/>
								) : (
									<Image
										src={user.profile_picture}
										alt={user.name}
										fill
										className="object-cover"
										unoptimized={user.profile_picture.startsWith('http')}
									/>
								)
							) : (
								<UserIcon className="h-12 w-12 text-gray-400" />
							)}
						</div>
							<div className="flex flex-col gap-2">
								{/* User Name */}
								<h1 className="text-4xl font-bold text-white">{user.name}</h1>
								{/* Rating */}
								<div className="flex items-center gap-2">
									<div className="flex items-center gap-1">
										{(() => {
											// Calculate average rating from reviews
											const averageRating = userRatings.length > 0
												? userRatings.reduce((sum, r) => sum + r.rating, 0) / userRatings.length
												: (user.rating || 0);
											
											return [1, 2, 3, 4, 5].map((star) => {
												const isFullyFilled = star <= Math.floor(averageRating);
												const isPartiallyFilled = star === Math.ceil(averageRating) && averageRating % 1 !== 0;
												const partialFill = isPartiallyFilled ? (averageRating % 1) * 100 : 0;
												
												return (
													<div key={star} className="relative inline-block">
														{/* Empty star background */}
														<Star className="h-5 w-5 fill-gray-600 text-gray-600" />
														{/* Filled star overlay */}
														{isFullyFilled ? (
															<Star className="h-5 w-5 fill-yellow-400 text-yellow-400 absolute top-0 left-0" />
														) : isPartiallyFilled ? (
															<div 
																className="absolute top-0 left-0 overflow-hidden"
																style={{ width: `${partialFill}%` }}
															>
																<Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
															</div>
														) : null}
													</div>
												);
											});
										})()}
									</div>
									<span className="text-white text-lg font-medium">
										{userRatings.length > 0
											? (userRatings.reduce((sum, r) => sum + r.rating, 0) / userRatings.length).toFixed(1)
											: (user.rating ? user.rating.toFixed(1) : "0.0")}
									</span>
									{userRatings.length === 0 && (!user.rating || user.rating === 0) && (
										<span className="text-gray-400 text-sm">(No ratings yet)</span>
									)}
								</div>
							</div>
						</div>
						{/* Edit Profile Button */}
						<Button
							variant="outline"
							className="bg-white/10 hover:bg-white/20 text-white border-white/20 cursor-pointer"
							onClick={handleOpenEditModal}
						>
							<Edit className="h-4 w-4 mr-2" />
							Edit Profile
						</Button>
					</div>
				</div>
			</section>

			{/* Middle Section - Create Listing */}
			<section className="py-8 border-t border-gray-300">
				<div className="container mx-auto px-6">
					<h2 className="text-2xl font-bold mb-6">Create Listing</h2>
					<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
						{/* Upload Images */}
						<div>
							<Label className="text-base font-medium mb-2 block">
								Upload Images
							</Label>
							<div className="relative bg-gray-200 rounded-lg p-8 min-h-[200px] flex flex-col items-center justify-center border-2 border-dashed border-gray-400">
								{uploadedImages.length > 0 ? (
									<div className="grid grid-cols-2 gap-2 w-full">
										{uploadedImages.map((img, idx) => (
											<div
												key={idx}
												className="relative w-full aspect-square rounded overflow-hidden"
											>
												<img
													src={img}
													alt={`Upload ${idx + 1}`}
													className="w-full h-full object-cover"
												/>
											</div>
										))}
									</div>
								) : (
									<>
										<ImageIcon className="h-12 w-12 text-gray-400 mb-2" />
										<p className="text-gray-500 text-sm">Click to upload</p>
									</>
								)}
								<input
									type="file"
									accept="image/*"
									multiple
									onChange={handleImageUpload}
									className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
								/>
							</div>
						</div>

						{/* Description */}
						<div className="flex flex-col">
							<Label htmlFor="title" className="text-base font-medium mb-2">
								Title
							</Label>
							<Input
								id="title"
								value={listingForm.title}
								onChange={(e) =>
									setListingForm({ ...listingForm, title: e.target.value })
								}
								placeholder="Enter listing title"
								className="mb-4 bg-white"
							/>
							<Label htmlFor="description" className="text-base font-medium mb-2">
								Description
							</Label>
							<Textarea
								id="description"
								value={listingForm.description}
								onChange={(e) =>
									setListingForm({
										...listingForm,
										description: e.target.value,
									})
								}
								placeholder="Write description..."
								className="flex-1 min-h-[200px] bg-gray-200 resize-none mb-4"
							/>
							<Label htmlFor="location" className="text-base font-medium mb-2 block">
								Location
							</Label>
							<Input
								id="location"
								value={listingForm.location || ""}
								onChange={(e) =>
									setListingForm({
										...listingForm,
										location: e.target.value,
									})
								}
								placeholder="Enter location (optional)"
								className="bg-white mb-4"
							/>
							<div className="mt-4 mb-4">
								<Label htmlFor="category" className="text-base font-medium mb-2 block">
									Category
								</Label>
								<select
									id="category"
									value={listingForm.category_id}
									onChange={(e) =>
										setListingForm({
											...listingForm,
											category_id: parseInt(e.target.value),
										})
									}
									className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
									disabled={loadingCategories}
								>
										{loadingCategories ? (
											<option>Loading categories...</option>
										) : categories.length === 0 ? (
											<option>No categories available</option>
										) : (
											<>
												{/* Default categories first */}
												{categories
													.filter((cat) =>
														["Electronics", "Jewelry", "Shoes", "Toys", "Collectibles", "Art", "Cars", "Clothing", "Furniture", "Sports & Outdoors"].includes(cat.name)
													)
													.map((category) => (
														<option key={category.id} value={category.id}>
															{category.name}
														</option>
													))}
												{/* Other categories */}
												{categories
													.filter(
														(cat) =>
															!["Electronics", "Jewelry", "Shoes", "Toys", "Collectibles", "Art", "Cars", "Clothing", "Furniture", "Sports & Outdoors"].includes(cat.name)
													)
													.map((category) => (
														<option key={category.id} value={category.id}>
															{category.name}
														</option>
													))}
											</>
										)}
									</select>
							</div>
							<div className="flex gap-4 mt-4">
								<div className="flex-1">
									<Label
										htmlFor="starting_bid"
										className="text-base font-medium mb-2 block"
									>
										Starting Bid
									</Label>
									<Input
										id="starting_bid"
										type="number"
										value={listingForm.starting_bid || ""}
										onChange={(e) =>
											setListingForm({
												...listingForm,
												starting_bid: parseFloat(e.target.value) || 0,
											})
										}
										placeholder="0.00"
										className="bg-white"
									/>
								</div>
								<div className="flex-1">
									<Label
										htmlFor="reserve_price"
										className="text-base font-medium mb-2 block"
									>
										Reserve Bid
									</Label>
									<Input
										id="reserve_price"
										type="number"
										value={listingForm.reserve_price || ""}
										onChange={(e) =>
											setListingForm({
												...listingForm,
												reserve_price: e.target.value
													? parseFloat(e.target.value)
													: undefined,
											})
										}
										placeholder="0.00 (optional)"
										className="bg-white"
									/>
								</div>
							</div>
							<div className="mt-4">
								<Label
									htmlFor="end_time"
									className="text-base font-medium mb-2 block"
								>
									End Time
								</Label>
								<Input
									id="end_time"
									type="datetime-local"
									value={listingForm.end_time}
									onChange={(e) =>
										setListingForm({
											...listingForm,
											end_time: e.target.value,
										})
									}
									className="bg-white"
								/>
								<p className="text-sm text-gray-500 mt-1">
									Enter the end time for your auction
								</p>
							</div>
							<Button
								onClick={handleCreateListing}
								disabled={isCreating}
								className="mt-4 bg-blue-600 hover:bg-blue-700 text-white cursor-pointer self-end"
							>
								<Upload className="h-4 w-4 mr-2" />
								{isCreating ? "Uploading..." : "Upload"}
							</Button>
						</div>
					</div>
				</div>
			</section>

			{/* Bottom Section - User's Listings */}
			<section className="py-8 border-t border-gray-300">
				<div className="container mx-auto px-6">
					<h2 className="text-2xl font-bold mb-6">
						Your Listings
						{!loadingAuctions && userAuctions.length > 0 && (
							<span className="text-lg font-normal text-gray-600 ml-2">
								({userAuctions.length} {userAuctions.length === 1 ? "listing" : "listings"})
							</span>
						)}
					</h2>
					<div>
						{loadingAuctions ? (
							<div className="text-center py-8">Loading listings...</div>
						) : userAuctions.length === 0 ? (
							<div className="text-center py-8 text-gray-600">
								No listings found
							</div>
						) : (
							<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
								{userAuctions.map((auction) => (
										<div
											key={auction.id}
											className="bg-white rounded-lg overflow-hidden shadow-md cursor-pointer hover:shadow-lg transition-shadow"
											onClick={() => router.push(`/auction/${auction.id}`)}
										>
											<div className="relative w-full aspect-square bg-gray-200">
												{auction.images && auction.images.length > 0 ? (
													auction.images[0].startsWith('data:') ? (
														<img
															src={auction.images[0]}
															alt={auction.title}
															className="w-full h-full object-cover"
														/>
													) : (
														<Image
															src={auction.images[0]}
															alt={auction.title}
															fill
															className="object-cover"
															unoptimized={auction.images[0].startsWith('http')}
														/>
													)
												) : (
													<div className="flex items-center justify-center h-full">
														<ImageIcon className="h-12 w-12 text-gray-400" />
													</div>
												)}
											</div>
											<div className="p-4">
												<h3 className="text-2xl font-extrabold uppercase tracking-wide text-gray-900 drop-shadow-md mb-2 line-clamp-2">
													{auction.title}
												</h3>
												<p className="text-sm text-gray-600">
													Highest Bid: <CountUp value={auction.current_bid} prefix="$" decimals={2} />
												</p>
											</div>
										</div>
								))}
							</div>
						)}
					</div>
				</div>
			</section>

			{/* Won Auctions Section */}
			<section className="py-8 border-t border-gray-700">
				<div className="container mx-auto px-6">
					<div className="flex items-center gap-2 mb-6">
						<Star className="h-6 w-6 text-yellow-400 fill-yellow-400" />
						<h2 className="text-2xl font-bold text-white">Auctions You've Won</h2>
					</div>
					<div>
						{loadingWonAuctions ? (
							<div className="text-center py-8 text-gray-400">Loading won auctions...</div>
						) : wonAuctions.length === 0 ? (
							<div className="bg-gray-800 rounded-lg shadow-md p-8 text-center">
								<p className="text-gray-400 text-lg">You haven't won any auctions yet.</p>
								<p className="text-sm text-gray-500 mt-2">Keep bidding to win auctions!</p>
							</div>
						) : (
							<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
								{wonAuctions.map((auction) => (
									<div
										key={auction.id}
										className="bg-gray-800 rounded-lg shadow-md overflow-hidden cursor-pointer hover:shadow-lg transition-shadow border-2 border-yellow-400 relative"
										onClick={() => router.push(`/auction/${auction.id}`)}
									>
										{/* Winner Badge */}
										<div className="absolute top-2 right-2 bg-yellow-500 text-white px-3 py-1 rounded-full text-xs font-bold z-10 flex items-center gap-1">
											<Star className="h-3 w-3 fill-white" />
											WON
										</div>
										<div className="relative w-full h-48 bg-gray-700 overflow-hidden">
											{auction.images && auction.images.length > 0 ? (
												auction.images[0].startsWith('data:') ? (
													<img
														src={auction.images[0]}
														alt={auction.title}
														className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
													/>
												) : (
													<Image
														src={auction.images[0]}
														alt={auction.title}
														fill
														className="object-cover hover:scale-105 transition-transform duration-300"
														unoptimized={auction.images[0].startsWith('http')}
													/>
												)
											) : (
												<div className="flex items-center justify-center h-full">
													<ImageIcon className="h-12 w-12 text-gray-500" />
												</div>
											)}
										</div>
										<div className="p-4">
											<h3 className="text-lg font-semibold text-white mb-2 line-clamp-2">
												{auction.title}
											</h3>
											<div className="flex items-center justify-between mb-2">
												<span className="text-sm text-gray-400">Winning Bid:</span>
												<span className="text-lg font-bold text-green-400">
													<CountUp value={auction.current_bid} prefix="$" decimals={2} />
												</span>
											</div>
											<p className="text-xs text-gray-500">
												Ended: {(() => {
													// Ensure UTC timestamps are parsed correctly
													const timestamp = String(auction.end_time);
													const hasTimezone = timestamp.endsWith('Z') || 
														/[\+\-]\d{2}:\d{2}$/.test(timestamp);
													const utcTimestamp = hasTimezone ? timestamp : timestamp + 'Z';
													return new Date(utcTimestamp).toLocaleString("en-US", { 
														timeZone: "America/Los_Angeles",
														year: "numeric",
														month: "short",
														day: "numeric",
														hour: "numeric",
														minute: "2-digit",
														hour12: true
													});
												})()} PST
											</p>
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			</section>

			{/* Reviews Section */}
			<section className="py-8 border-t border-gray-300">
				<div className="container mx-auto px-6">
					<div className="mb-6">
						<h2 className="text-2xl font-bold">
							Reviews
							{!loadingRatings && userRatings.length > 0 && (
								<span className="text-lg font-normal text-gray-600 ml-2">
									({userRatings.length} {userRatings.length === 1 ? "review" : "reviews"})
								</span>
							)}
						</h2>
					</div>
					<div>
						{loadingRatings && isInitialLoad ? (
							<div className="text-center py-8">Loading reviews...</div>
						) : userRatings.length === 0 ? (
							<div className="text-center py-8 text-gray-600">
								No reviews yet
							</div>
						) : (
							<div className="space-y-4">
								{userRatings.map((rating) => (
									<div
										key={rating.id}
										className="bg-white rounded-lg shadow-md p-6 border border-gray-200"
									>
										<div className="flex items-start justify-between mb-3">
											<div className="flex items-center gap-3">
												<div className="flex items-center gap-1">
													{[1, 2, 3, 4, 5].map((star) => {
														const isFilled = star <= rating.rating;
														return (
															<Star
																key={star}
																className={`h-5 w-5 ${
																	isFilled
																		? "fill-yellow-400 text-yellow-400"
																		: "fill-gray-300 text-gray-300"
																}`}
															/>
														);
													})}
												</div>
												<span className="text-lg font-semibold text-gray-700">
													{rating.rating} {rating.rating === 1 ? "star" : "stars"}
												</span>
											</div>
											<div className="flex items-center gap-2">
												<div className="text-sm text-gray-500">
													{rating.rater?.name || "Anonymous"}
												</div>
												{isAdmin && (
													<Button
														variant="ghost"
														size="sm"
														onClick={() => handleDeleteRating(rating.id)}
														disabled={deletingRatingId === rating.id}
														className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
													>
														<Trash2 className="h-4 w-4" />
													</Button>
												)}
											</div>
										</div>
										{rating.comment && (
											<p className="text-gray-700 mt-2">{rating.comment}</p>
										)}
										<div className="text-xs text-gray-400 mt-3">
											{new Date(rating.created_at).toLocaleDateString("en-US", {
												year: "numeric",
												month: "long",
												day: "numeric",
											})}
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			</section>

			{/* Edit Profile Modal */}
			{showEditModal && (
				<div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
					<div className="bg-gray-900 rounded-lg shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto border border-gray-700">
						{/* Modal Header */}
						<div className="flex items-center justify-between p-6 bg-gray-800 rounded-t-lg border-b border-gray-700">
							<h2 className="text-2xl font-bold text-white">Edit Profile</h2>
							<Button
								variant="ghost"
								size="icon"
								onClick={handleCloseEditModal}
								className="h-8 w-8 text-white hover:bg-white/20 cursor-pointer hover:text-white"
							>
								<X className="h-5 w-5" />
							</Button>
						</div>

						{/* Modal Body */}
						<div className="p-6 space-y-5 bg-gray-900">
							{/* Profile Picture Upload */}
							<div>
								<Label className="text-base font-semibold mb-2 block text-white">
									Profile Picture
								</Label>
								<div className="flex items-center gap-4">
									<div className="w-20 h-20 rounded-full bg-gray-800 border-2 border-gray-600 flex items-center justify-center overflow-hidden flex-shrink-0">
										{editForm.profilePicture ? (
											<img
												src={editForm.profilePicture}
												alt="Profile preview"
												className="w-full h-full object-cover"
											/>
										) : (
											<UserIcon className="h-10 w-10 text-gray-500" />
										)}
									</div>
									<div className="flex-1">
										<label
											htmlFor="profile-picture-upload"
											className="cursor-pointer inline-block px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
										>
											{editForm.profilePicture ? "Change Picture" : "Upload Picture"}
										</label>
										<input
											id="profile-picture-upload"
											type="file"
											accept="image/*"
											onChange={handleProfilePictureUpload}
											className="hidden"
										/>
										{editForm.profilePicture && (
											<button
												type="button"
												onClick={() => setEditForm({ ...editForm, profilePicture: "" })}
												className="ml-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white cursor-pointer rounded-lg text-sm font-medium transition-colors"
											>
												Remove
											</button>
										)}
										<p className="text-xs text-gray-400 mt-1">Max size: 5MB</p>
									</div>
								</div>
							</div>

							<div>
								<Label htmlFor="edit-name" className="text-base font-semibold mb-2 block text-white">
									Name
								</Label>
								<Input
									id="edit-name"
									value={editForm.name}
									onChange={(e) =>
										setEditForm({ ...editForm, name: e.target.value })
									}
									placeholder="Enter your name"
									className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-400 focus:border-blue-500 focus:ring-blue-500"
								/>
							</div>

							<div>
								<Label htmlFor="edit-email-display" className="text-base font-semibold mb-2 block text-white">
									Email
								</Label>
								<Input
									id="edit-email-display"
									type="email"
									value={editForm.email}
									disabled
									className="bg-gray-700 border-gray-600 text-gray-400 cursor-not-allowed"
								/>
								<p className="text-sm text-gray-500 mt-1">Email cannot be changed</p>
							</div>

							<div>
								<Label htmlFor="edit-password" className="text-base font-semibold mb-2 block text-white">
									New Password <span className="text-sm font-normal text-gray-400">(leave blank to keep current)</span>
								</Label>
								<Input
									id="edit-password"
									type="password"
									value={editForm.password}
									onChange={(e) =>
										setEditForm({ ...editForm, password: e.target.value })
									}
									placeholder="Enter new password"
									className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-400 focus:border-blue-500 focus:ring-blue-500"
								/>
							</div>

							{editForm.password && (
								<div>
									<Label
										htmlFor="edit-confirm-password"
										className="text-base font-semibold mb-2 block text-white"
									>
										Confirm New Password
									</Label>
									<Input
										id="edit-confirm-password"
										type="password"
										value={editForm.confirmPassword}
										onChange={(e) =>
											setEditForm({ ...editForm, confirmPassword: e.target.value })
										}
										placeholder="Confirm new password"
										className="bg-gray-800 border-gray-600 text-white placeholder:text-gray-400 focus:border-blue-500 focus:ring-blue-500"
									/>
								</div>
							)}
						</div>

						{/* Modal Footer */}
						<div className="flex items-center justify-end gap-3 p-6 border-t border-gray-700 bg-gray-800 rounded-b-lg">
							<Button
								variant="outline"
								onClick={handleCloseEditModal}
								disabled={isUpdating}
								className="border-gray-600 text-gray-300 hover:bg-gray-700 cursor-pointer hover:text-white"
							>
								Cancel
							</Button>
							<Button
								onClick={handleUpdateProfile}
								disabled={isUpdating}
								className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer font-medium"
							>
								{isUpdating ? "Saving..." : "Save Changes"}
							</Button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
