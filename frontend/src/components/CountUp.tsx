"use client";

import { useEffect, useState, useRef } from "react";

interface CountUpProps {
	value: number;
	duration?: number;
	decimals?: number;
	prefix?: string;
	suffix?: string;
}

export function CountUp({
	value,
	duration = 1000,
	decimals = 0,
	prefix = "",
	suffix = "",
}: CountUpProps) {
	const [displayValue, setDisplayValue] = useState(0);
	const previousValueRef = useRef<number | null>(null);
	const animationFrameRef = useRef<number | null>(null);

	useEffect(() => {
		// Cancel any ongoing animation
		if (animationFrameRef.current) {
			cancelAnimationFrame(animationFrameRef.current);
		}

		const isFirstMount = previousValueRef.current === null;
		const startValue = isFirstMount ? 0 : (previousValueRef.current || 0);
		const endValue = value;
		previousValueRef.current = value;

		// If values are the same, just set it
		if (startValue === endValue) {
			setDisplayValue(endValue);
			return;
		}

		let startTime: number | null = null;

		const animate = (currentTime: number) => {
			if (startTime === null) {
				startTime = currentTime;
			}

			const elapsed = currentTime - startTime;
			const progress = Math.min(elapsed / duration, 1);

			// Easing function for smooth animation (easeOutQuart)
			const easeOutQuart = 1 - Math.pow(1 - progress, 4);

			const currentValue = startValue + (endValue - startValue) * easeOutQuart;
			setDisplayValue(currentValue);

			if (progress < 1) {
				animationFrameRef.current = requestAnimationFrame(animate);
			} else {
				setDisplayValue(endValue);
				animationFrameRef.current = null;
			}
		};

		animationFrameRef.current = requestAnimationFrame(animate);

		// Cleanup function
		return () => {
			if (animationFrameRef.current) {
				cancelAnimationFrame(animationFrameRef.current);
			}
		};
	}, [value, duration]);

	// Format the value based on decimals
	const formattedValue = (() => {
		if (decimals > 0) {
			return displayValue.toFixed(decimals);
		}
		const rounded = Math.round(displayValue);
		return rounded.toLocaleString();
	})();

	return (
		<span>
			{prefix}
			{formattedValue}
			{suffix}
		</span>
	);
}

