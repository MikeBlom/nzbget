/*
 * This file is part of nzbget. See <https://nzbget.com>.
 *
 * Copyright (C) 2026 Denis <denis@nzbget.com>
 * 
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */


 var I18n = (new function($)
 {
	'use strict';
 
	var translations = {};
	var baseTranslations = {};
	var currentLocale = 'en'; 
	var availableLangs = [];
	var speedUnit = 'MB/s'; 

	// Polyfill for Intl.DateTimeFormat for very old browsers
	if (typeof window.Intl === 'undefined' || typeof window.Intl.DateTimeFormat === 'undefined') {
		window.Intl = window.Intl || {};
		window.Intl.DateTimeFormat = function(locale, options) {
			this.options = options || {};
			this.locale = locale || 'en-US';

			this.format = function(date) {
				if (!date || isNaN(date.getTime())) return '';

				var datePart = date.toLocaleDateString(this.locale, {
					year: this.options.year,
					month: this.options.month,
					day: this.options.day
				});

				if (this.options.hour && this.options.minute) {
					var h = date.getHours();
					var m = date.getMinutes();
					var s = date.getSeconds();
					var suffix = '';

					if (this.options.hour12 === true) {
						suffix = h >= 12 ? ' PM' : ' AM';
						h = h % 12;
						h = h ? h : 12; 
					}

					var timeStr = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
					
					if (this.options.second) {
						timeStr += ':' + (s < 10 ? '0' : '') + s;
					}
					
					return datePart + ', ' + timeStr + suffix;
				}
				
				return datePart;
			};
		};
	}

	this.init = function()
	{
		// 1. Load available languages from source
		$.ajax({
			url: 'locales.source.json',
			dataType: 'json',
			async: false,
			cache: true,
			success: function(data)
			{
				if (data) {
					if (data['__LOCALES__']) {
						var locales = data['__LOCALES__'];
						for (var code in locales) {
							if (locales.hasOwnProperty(code)) {
								availableLangs.push({ code: code, name: locales[code] });
							}
						}
					}
					// Load default English messages from source
					for (var key in data) {
						if (key !== '__LOCALES__' && data.hasOwnProperty(key) && data[key] && data[key].message) {
							baseTranslations[key] = data[key].message;
							translations[key] = data[key].message;
						}
					}
				}
			},
			error: function()
			{
				console.error("Failed to load locales.source.json");
			}
		});

		// 2. Language Detection
		var savedLang = localStorage.getItem('Language');
		if (savedLang && this.isValidLang(savedLang))
		{
			currentLocale = savedLang;
		}
		else
		{
			// Try to get exact match from browser, or fallback to language match
			var browserLang = navigator.language || navigator.userLanguage; 
			if (browserLang)
			{
				if (this.isValidLang(browserLang)) {
					currentLocale = browserLang;
				} else {
					// Fallback to base language (e.g., "fr-CA" -> "fr")
					var shortLang = browserLang.split('-')[0].toLowerCase();
					for (var i = 0; i < availableLangs.length; i++) {
						if (availableLangs[i].code.toLowerCase() === shortLang) {
							currentLocale = availableLangs[i].code;
							break;
						}
					}
				}
			}
		}
 
		// 3. Unit Detection
		var savedSpeedUnit = localStorage.getItem('SpeedUnit');
		if (savedSpeedUnit)
		{
			speedUnit = savedSpeedUnit;
		}

		// 4. Load Locale Files
		if (currentLocale !== 'en')
		{
			if (!this.loadLocale(currentLocale)) {
				currentLocale = 'en';
				localStorage.setItem('Language', 'en');
			}
		}
	};

	this.loadLocale = function(langCode)
	{
		var success = false;
		var url = '_locales/' + langCode + '/messages.json';
		$.ajax({
			url: url,
			dataType: 'json',
			async: false, 
			cache: true,
			success: function(data)
			{
				// Merge new translations into existing ones
				for (var key in data) {
					if (data.hasOwnProperty(key)) {
						translations[key] = data[key];
					}
				}
				success = true;
			},
			error: function()
			{
				console.error("Failed to load " + url);
			}
		});
		return success;
	};
 
	this.isValidLang = function(code)
	{
		for (var i = 0; i < availableLangs.length; i++)
		{
			if (availableLangs[i].code === code) return true;
		}
		return false;
	};
 
	// Simple format function for Chrome-style $1, $2 placeholders
	this.format = function(format, args) {
		if (typeof format !== 'string') format = String(format);
		return format.replace(/\$(\d+)/g, function(match, number) { 
			// $1 corresponds to args[0], $2 to args[1], etc.
			var val = args[parseInt(number) - 1];
			return typeof val != 'undefined' ? val : match;
		});
	};
 
	this.translate = function(key)
	{
		var text = key;
		if (translations && translations[key])
		{
			text = translations[key];
		}
		
		if (arguments.length > 1) {
			var args = Array.prototype.slice.call(arguments, 1);
			return this.format(text, args);
		}
		
		return text;
	};
	
	this.translatePage = function(context)
	{
		var $context = context ? $(context) : $(document);

		// 1. Process Text Content
		$context.find('[data-i18n]').add($context.filter('[data-i18n]')).each(function()
		{
			var $this = $(this);
			var key = $this.attr('data-i18n');
			
			var translateArgs = [key];
			var i = 1;
			while (this.hasAttribute('data-i18n-arg-' + i)) {
				translateArgs.push(this.getAttribute('data-i18n-arg-' + i));
				i++;
			}

			var translated = I18n.translate.apply(I18n, translateArgs);
			if ($this.text() !== translated && (translated !== key || $this.text() === "")) {
				$this.data('i18n-last', translated);
				$this.text(translated);
			}
		});
		
		// 2. Process Title Attribute
		$context.find('[data-i18n-title]').add($context.filter('[data-i18n-title]')).each(function()
		{
			var $this = $(this);
			var key = $this.attr('data-i18n-title');
			
			var translateArgs = [key];
			var i = 1;
			while (this.hasAttribute('data-i18n-title-arg-' + i)) {
				translateArgs.push(this.getAttribute('data-i18n-title-arg-' + i));
				i++;
			}

			var translated = I18n.translate.apply(I18n, translateArgs);
			if ($this.attr('title') !== translated && (translated !== key || !$this.attr('title'))) {
				$this.data('i18n-title-last', translated);
				$this.attr('title', translated);
			}
		});

		// 3. Process Placeholder Attribute
		$context.find('[data-i18n-placeholder]').add($context.filter('[data-i18n-placeholder]')).each(function()
		{
			var $this = $(this);
			var key = $this.attr('data-i18n-placeholder');
			
			var translateArgs = [key];
			var i = 1;
			while (this.hasAttribute('data-i18n-placeholder-arg-' + i)) {
				translateArgs.push(this.getAttribute('data-i18n-placeholder-arg-' + i));
				i++;
			}
 
			var translated = I18n.translate.apply(I18n, translateArgs);
			if ($this.attr('placeholder') !== translated && (translated !== key || !$this.attr('placeholder'))) {
				$this.data('i18n-placeholder-last', translated);
				$this.attr('placeholder', translated);
			}
		});

		// 4. Process HTML Content
		$context.find('[data-i18n-html]').add($context.filter('[data-i18n-html]')).each(function()
		{
			var $this = $(this);
			var key = $this.attr('data-i18n-html');
			
			var translateArgs = [key];
			var i = 1;
			while (this.hasAttribute('data-i18n-html-arg-' + i)) {
				translateArgs.push(this.getAttribute('data-i18n-html-arg-' + i));
				i++;
			}
 
			var translated = I18n.translate.apply(I18n, translateArgs);
			if ($(this).html() !== translated && (translated !== key || $(this).html() === "")) {
				$this.data('i18n-last', translated);
				$(this).html(translated);
				I18n.translatePage($this.children());
			}
		});
	};
 
	this.getCurrentLang = function()
	{
		return currentLocale;
	};

	this.getLocale = function()
	{
		return currentLocale;
	};

	 this.getTimeFormatOptions = function ()
	 {
		return {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false
		};	 
	}
 
	this.getAvailableLangs = function()
	{
		return availableLangs;
	};
 
	this.setLanguage = function(localeCode)
	{
		if (this.isValidLang(localeCode))
		{
			currentLocale = localeCode;
			localStorage.setItem('Language', localeCode);
			
			// Reset translations to English base
			translations = {};
			for (var key in baseTranslations) {
				if (baseTranslations.hasOwnProperty(key)) {
					translations[key] = baseTranslations[key];
				}
			}

			// Load new locale strings and apply without reload
			if (currentLocale !== 'en')
			{
				if (!this.loadLocale(currentLocale)) {
					currentLocale = 'en';
					localStorage.setItem('Language', 'en');
					localeCode = 'en';
				}
			}
			this.translatePage();
			
			// Update Language Switcher UI dynamically
			$('.lang-btn').removeClass('btn-active');
			$('.lang-btn[data-val="' + localeCode + '"]').addClass('btn-active');

			// Redraw tables to update localized dates and times
			if (typeof Downloads !== 'undefined' && Downloads.redraw) Downloads.redraw(true);
			if (typeof History !== 'undefined' && History.redraw) History.redraw(true);
			if (typeof Status !== 'undefined' && Status.redraw) Status.redraw();
			if (typeof Statistics !== 'undefined' && Statistics.redraw) Statistics.redraw();
			if (typeof StatDialog !== 'undefined' && StatDialog.redraw) StatDialog.redraw();
			if (typeof Messages !== 'undefined' && Messages.redraw) Messages.redraw();
			if (typeof Statistics !== 'undefined' && Statistics.update) Statistics.update();
			if (typeof Statistics !== 'undefined' && Statistics.redraw) Statistics.redraw();
			if (typeof Config !== 'undefined' && Config.redraw) Config.redraw();
		}
	};
	
	this.getSpeedUnit = function()
	{
		return speedUnit;
	};

	this.setSpeedUnit = function(unit)
	{
		if (unit === 'MB/s' || unit === 'Mb/s') {
			speedUnit = unit;
			localStorage.setItem('SpeedUnit', speedUnit);
			
			// Update UI dynamically
			$('.unit-btn').removeClass('btn-active');
			$('.unit-btn[data-val="' + speedUnit + '"]').addClass('btn-active');
			
			// Redraw relevant components if available to reflect new units
			if (typeof Status !== 'undefined' && Status.redraw) Status.redraw();
			if (typeof SystemInfo !== 'undefined' && SystemInfo.redraw) SystemInfo.redraw();
			if (typeof Statistics !== 'undefined' && Statistics.redraw) Statistics.redraw();
			if (typeof StatDialog !== 'undefined' && StatDialog.redraw) StatDialog.redraw();
		}
	};

	this.toggleSpeedUnit = function()
	{
		this.setSpeedUnit((speedUnit === 'MB/s') ? 'Mb/s' : 'MB/s');
	};

	this.init();

	$(document).ready(function() {
		I18n.translatePage();
	});
}(jQuery));
