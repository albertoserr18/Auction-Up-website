"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SliderProps {
	value: number[];
	onValueChange: (value: number[]) => void;
	min?: number;
	max?: number;
	step?: number;
	className?: string;
}

export function Slider({
	value,
	onValueChange,
	min = 0,
	max = 100,
	step = 1,
	className,
}: SliderProps) {
	const [localValue, setLocalValue] = React.useState(value);

	React.useEffect(() => {
		setLocalValue(value);
	}, [value]);

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const newValue = parseFloat(e.target.value);
		if (localValue.length === 1) {
			const updated = [newValue];
			setLocalValue(updated);
			onValueChange(updated);
		} else {
			// For range slider, update the appropriate value
			const updated = [...localValue];
			updated[0] = newValue;
			setLocalValue(updated);
			onValueChange(updated);
		}
	};

	const handleChangeMax = (e: React.ChangeEvent<HTMLInputElement>) => {
		const newValue = parseFloat(e.target.value);
		if (localValue.length > 1) {
			const updated = [...localValue];
			updated[1] = newValue;
			setLocalValue(updated);
			onValueChange(updated);
		}
	};

	return (
		<div className={cn("w-full space-y-2", className)}>
			{localValue.length === 1 ? (
				<input
					type="range"
					min={min}
					max={max}
					step={step}
					value={localValue[0]}
					onChange={handleChange}
					className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
				/>
			) : (
				<div className="space-y-4">
					<input
						type="range"
						min={min}
						max={max}
						step={step}
						value={localValue[0]}
						onChange={handleChange}
						className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
					/>
					<input
						type="range"
						min={min}
						max={max}
						step={step}
						value={localValue[1]}
						onChange={handleChangeMax}
						className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
					/>
				</div>
			)}
		</div>
	);
}

