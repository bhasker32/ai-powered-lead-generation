import { api, LightningElement, wire } from 'lwc';
import { getFieldValue, getRecord } from 'lightning/uiRecordApi';
import ID from '@salesforce/schema/Lead.Id';
import SCORE from '@salesforce/schema/Lead.Qualification_Score__c';
import PRIORITY from '@salesforce/schema/Lead.Qualification_Priority__c';
import VISITS from '@salesforce/schema/Lead.Web_Visits__c';
import PRICING from '@salesforce/schema/Lead.Pricing_Page_Visit__c';
import DEMO from '@salesforce/schema/Lead.Demo_Requested__c';
import SEGMENT from '@salesforce/schema/Lead.Target_Segment__c';
import TIMELINE from '@salesforce/schema/Lead.Purchase_Timeline_Days__c';
import CONSENT from '@salesforce/schema/Lead.Follow_Up_Consent__c';
import EMAIL_OPTOUT from '@salesforce/schema/Lead.HasOptedOutOfEmail';
import DO_NOT_CALL from '@salesforce/schema/Lead.DoNotCall';

const OPTIONAL_FIELDS = [SCORE, PRIORITY, VISITS, PRICING, DEMO, SEGMENT, TIMELINE, CONSENT, EMAIL_OPTOUT, DO_NOT_CALL];

export default class LeadQualification extends LightningElement {
    @api recordId;

    @wire(getRecord, { recordId: '$recordId', fields: [ID], optionalFields: OPTIONAL_FIELDS })
    lead;

    get score() {
        return getFieldValue(this.lead.data, SCORE);
    }

    get priority() {
        return getFieldValue(this.lead.data, PRIORITY);
    }

    get hasQualification() {
        return this.score != null && this.priority != null;
    }

    get signals() {
        const record = this.lead.data;
        const visits = getFieldValue(record, VISITS);
        const timeline = getFieldValue(record, TIMELINE);
        return [
            getFieldValue(record, DEMO) && 'Demo requested',
            getFieldValue(record, PRICING) && 'Visited pricing page',
            visits > 0 && `${visits} website visits`,
            getFieldValue(record, SEGMENT) && 'Matches target segment',
            timeline != null && `Purchase timeline: ${timeline} days`
        ].filter(Boolean);
    }

    get followUp() {
        const record = this.lead.data;
        const consent = getFieldValue(record, CONSENT);
        const emailOptOut = getFieldValue(record, EMAIL_OPTOUT);
        const doNotCall = getFieldValue(record, DO_NOT_CALL);
        if (consent === false || emailOptOut === true || doNotCall === true) {
            return 'Internal review only';
        }
        if (consent === true && emailOptOut === false && doNotCall === false) {
            return 'Confirm the permitted contact channel';
        }
        return 'Check communication preferences';
    }
}
