"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import { auctionApi, categoryApi, Auction, Category } from "@/lib/api";
import { Image as ImageIcon } from "lucide-react";
import { CountUp } from "@/components/CountUp";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SearchPage() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const query = searchParams.get("q") || "";

	const [auctions, setAuctions] = useState<Auction[]>([]);
	const [loading, setLoading] = useState(true);
	const [filteredAuctions, setFilteredAuctions] = useState<Auction[]>([]);
	const [categories, setCategories] = useState<Category[]>([]);

	// Filter states
	const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
	const [selectedCategories, setSelectedCategories] = useState<number[]>([]);
	const [locationFilter, setLocationFilter] = useState("");
	const [timeLeftHours, setTimeLeftHours] = useState<[number, number]>([0, 168]); // 0 to 168 hours (1 week)

	useEffect(() => {
		if (query) {
			loadSearchResults();
		}
		loadCategories();
	}, [query]);

	useEffect(() => {
		applyFilters();
	}, [auctions, priceRange, selectedCategories, locationFilter, timeLeftHours]);

	const loadSearchResults = async () => {
		try {
			setLoading(true);
			const results = await auctionApi.searchAuctions(query);
			setAuctions(results);
			setFilteredAuctions(results);
		} catch (error) {
			console.error("Error searching auctions:", error);
			setAuctions([]);
			setFilteredAuctions([]);
		} finally {
			setLoading(false);
		}
	};

	const loadCategories = async () => {
		try {
			const categoriesData = await categoryApi.getCategories();
			setCategories(categoriesData);
		} catch (error) {
			console.error("Error loading categories:", error);
		}
	};

	const applyFilters = () => {
		let filtered = [...auctions];

		// Price range filter
		filtered = filtered.filter(
			(auction) =>
				auction.current_bid >= priceRange[0] && auction.current_bid <= priceRange[1]
		);

		// Category filter
		if (selectedCategories.length > 0) {
			filtered = filtered.filter((auction) =>
				selectedCategories.includes(auction.category_id)
			);
		}

		// Location filter
		if (locationFilter.trim()) {
			filtered = filtered.filter((auction) => {
				if (!auction.location) return false;
				return auction.location
					.toLowerCase()
					.includes(locationFilter.toLowerCase().trim());
			});
		}

		// Time left filter (hours)
		filtered = filtered.filter((auction) => {
			const endTime = new Date(auction.end_time);
			const now = new Date();
			const hoursLeft = (endTime.getTime() - now.getTime()) / (1000 * 60 * 60);
			return hoursLeft >= timeLeftHours[0] && hoursLeft <= timeLeftHours[1];
		});

		setFilteredAuctions(filtered);
	};

	if (!query) {
		return (
			<div className="min-h-screen bg-gray-900">
				<div className="container mx-auto py-10 text-center">
					<p className="text-gray-400">Please enter a search query</p>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-gray-900">
			<div className="container mx-auto px-6 py-8">
				<div className="flex gap-8">
					{/* Sidebar Filters */}
					<aside className="w-64 flex-shrink-0">
						<div className="bg-gray-800 rounded-lg shadow-md p-6 sticky top-4 border border-gray-700">
							<h2 className="text-2xl font-bold mb-6 text-white">Filters</h2>

							{/* Price Range */}
							<div className="mb-6">
								<Label className="text-base font-semibold mb-3 block text-white">
									Price Range
								</Label>
								<div className="space-y-2">
									<div className="flex gap-2">
										<Input
											type="number"
											value={priceRange[0]}
											onChange={(e) =>
												setPriceRange([Number(e.target.value), priceRange[1]])
											}
											className="w-20 bg-gray-700 border-gray-600 text-white"
											placeholder="Min"
										/>
										<span className="self-center text-gray-300">-</span>
										<Input
											type="number"
											value={priceRange[1]}
											onChange={(e) =>
												setPriceRange([priceRange[0], Number(e.target.value)])
											}
											className="w-20 bg-gray-700 border-gray-600 text-white"
											placeholder="Max"
										/>
									</div>
								</div>
							</div>

							{/* Category */}
							<div className="mb-6">
								<Label className="text-base font-semibold mb-3 block text-white">
									Category
								</Label>
								<div className="space-y-2 max-h-48 overflow-y-auto">
									{categories.map((category) => (
										<label
											key={category.id}
											className="flex items-center gap-2 cursor-pointer text-gray-300 hover:text-white"
										>
											<input
												type="checkbox"
												checked={selectedCategories.includes(category.id)}
												onChange={(e) => {
													if (e.target.checked) {
														setSelectedCategories([...selectedCategories, category.id]);
													} else {
														setSelectedCategories(
															selectedCategories.filter((id) => id !== category.id)
														);
													}
												}}
												className="w-4 h-4 accent-blue-600"
											/>
											<span>{category.name}</span>
										</label>
									))}
								</div>
							</div>

							{/* Location */}
							<div className="mb-6">
								<Label className="text-base font-semibold mb-3 block text-white">
									Location
								</Label>
								<Input
									type="text"
									value={locationFilter}
									onChange={(e) => setLocationFilter(e.target.value)}
									placeholder="Enter location..."
									className="bg-gray-700 border-gray-600 text-white placeholder:text-gray-400"
								/>
							</div>

							{/* Time Left */}
							<div className="mb-6">
								<Label className="text-base font-semibold mb-3 block text-white">
									Time Left
								</Label>
								<div className="space-y-2">
									<Slider
										value={timeLeftHours}
										onValueChange={(value) =>
											setTimeLeftHours(value as [number, number])
										}
										min={0}
										max={168}
										step={1}
										className="w-full"
									/>
									<div className="flex items-center justify-between text-sm text-gray-300">
										<span>
											{timeLeftHours[0] === 0
												? "Now"
												: timeLeftHours[0] < 24
													? `${timeLeftHours[0]}h`
													: `${Math.floor(timeLeftHours[0] / 24)}d ${timeLeftHours[0] % 24}h`}
										</span>
										<span>
											{timeLeftHours[1] === 168
												? "1 week+"
												: timeLeftHours[1] < 24
													? `${timeLeftHours[1]}h`
													: `${Math.floor(timeLeftHours[1] / 24)}d ${timeLeftHours[1] % 24}h`}
										</span>
									</div>
								</div>
							</div>
						</div>
					</aside>

					{/* Main Content */}
					<main className="flex-1">
						<div className="mb-6">
							<h1 className="text-3xl font-bold mb-2 text-white">
								Search Results for "{query}"
							</h1>
							<p className="text-gray-400">
								{filteredAuctions.length} auction{filteredAuctions.length !== 1 ? "s" : ""} found
							</p>
						</div>

						{loading ? (
							<div className="text-center py-12">
								<p className="text-gray-400">Loading search results...</p>
							</div>
						) : filteredAuctions.length === 0 ? (
							<div className="text-center py-12">
								<p className="text-gray-400">No auctions found matching your search.</p>
							</div>
						) : (
							<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
								{filteredAuctions.map((auction) => (
									<div
										key={auction.id}
										className="bg-gray-800 rounded-lg overflow-hidden shadow-md cursor-pointer hover:shadow-lg transition-shadow border border-gray-700"
										onClick={() => router.push(`/auction/${auction.id}`)}
									>
									<div className="relative w-full aspect-square bg-gray-700">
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
												<ImageIcon className="h-12 w-12 text-gray-500" />
											</div>
										)}
									</div>
										<div className="p-4">
											<h3 className="font-semibold mb-2 line-clamp-2 text-white">
												{auction.title}
											</h3>
											<p className="text-sm text-gray-400 mb-2">
												Current Bid: <span className="text-white font-bold"><CountUp value={auction.current_bid} prefix="$" decimals={2} /></span>
											</p>
											{auction.seller && auction.seller_id && (
												<div 
													className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-700 cursor-pointer hover:opacity-80 transition-opacity"
													onClick={(e) => {
														e.stopPropagation();
														e.preventDefault();
														router.push(`/user/${auction.seller_id}`);
													}}
												>
													<div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden flex-shrink-0 relative">
														{auction.seller.profile_picture ? (
															auction.seller.profile_picture.startsWith('data:') ? (
																<img
																	src={auction.seller.profile_picture}
																	alt={auction.seller.name}
																	className="w-full h-full object-cover"
																/>
															) : (
																<Image
																	src={auction.seller.profile_picture}
																	alt={auction.seller.name}
																	fill
																	className="object-cover"
																	unoptimized={auction.seller.profile_picture.startsWith('http')}
																/>
															)
														) : (
															<span className="text-xs text-gray-400">U</span>
														)}
													</div>
													<span className="text-xs text-gray-400 truncate">
														{auction.seller.name}
													</span>
												</div>
											)}
											{auction.description && (
												<p className="text-xs text-gray-500 line-clamp-2 mt-2">
													{auction.description}
												</p>
											)}
										</div>
									</div>
								))}
							</div>
						)}
					</main>
				</div>
			</div>
		</div>
	);
}

